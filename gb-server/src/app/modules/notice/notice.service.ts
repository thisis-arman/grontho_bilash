import httpStatus from "http-status";
import { FilterQuery, Types } from "mongoose";
import AppError from "../../errors/AppError";
import { escapeRegex } from "../../utils/content";
import { readSource } from "./notice.collector";
import {
  NOTICE_AUDIENCES,
  NOTICE_STATUSES,
  NOTICE_TYPES,
  NoticeModel,
  NoticeSourceModel,
  TNotice,
  TNoticeAudience,
  TNoticeStatus,
} from "./notice.model";
import { isPrivate, sortNotice } from "./notice.sort";
import { MANUAL_SOURCES, NOTICE_SOURCES, NoticeSource } from "./notice.sources";

const DAY = 24 * 60 * 60_000;
const KEEP_DAYS = 45; // older notices are not worth an admin's time
const RUN_KEY = "_run";
const PAGE = 30;

const oneOf = <T extends string>(list: readonly T[], value: unknown) => list.find((x) => x === value);
const pageNo = (value: unknown) => Math.min(500, Math.max(1, Math.floor(Number(value)) || 1));

// ── Collecting ───────────────────────────────────────────────────────────

const collectOne = async (source: NoticeSource) => {
  const now = new Date();
  try {
    const rows = await readSource(source);
    const fresh = rows.filter((r) => now.getTime() - r.date.getTime() < KEEP_DAYS * DAY && !isPrivate(r.title));
    let added = 0;
    if (fresh.length) {
      const result = await NoticeModel.bulkWrite(
        fresh.map((r) => {
          const { office, type, audiences } = sortNotice(r.title, source.audience);
          const key = `${source.key}|${r.url === source.page ? `${r.title}|${r.date.toISOString().slice(0, 10)}` : r.url}`;
          return {
            updateOne: {
              filter: { key },
              // Only for new notices: an admin's edits are never overwritten.
              update: {
                $setOnInsert: {
                  key,
                  source: source.key,
                  sourceName: source.name,
                  title: r.title,
                  url: r.url,
                  noticeDate: r.date,
                  type,
                  audiences,
                  deadline: null,
                  status: (office ? "hidden" : "pending") as TNoticeStatus,
                  autoHidden: office,
                },
              },
              upsert: true,
            },
          };
        }),
        { ordered: false }
      );
      added = result.upsertedCount;
    }
    const newestNoticeAt = new Date(Math.max(...rows.map((r) => r.date.getTime())));
    await NoticeSourceModel.updateOne(
      { key: source.key },
      { $set: { lastTriedAt: now, lastOkAt: now, newestNoticeAt }, $unset: { lastError: 1 } },
      { upsert: true }
    );
    return { source: source.key, added, error: null };
  } catch (error) {
    const e = error as Error & { cause?: { code?: string } };
    const lastError = e.name === "TimeoutError" ? "The site did not answer in time" : e.cause?.code ?? e.message;
    await NoticeSourceModel.updateOne({ key: source.key }, { $set: { lastTriedAt: now, lastError } }, { upsert: true });
    return { source: source.key, added: 0, error: lastError };
  }
};

// Checks every source at once. Skipped when the last check began less than
// `minGapMs` ago, so a timer and a button press cannot run it twice.
const collect = async (minGapMs: number) => {
  const now = new Date();
  await NoticeSourceModel.updateOne({ key: RUN_KEY }, { $setOnInsert: { key: RUN_KEY } }, { upsert: true });
  const started = await NoticeSourceModel.updateOne(
    { key: RUN_KEY, $or: [{ lastTriedAt: null }, { lastTriedAt: { $lt: new Date(now.getTime() - minGapMs) } }] },
    { $set: { lastTriedAt: now } }
  );
  if (!started.modifiedCount) return { ran: false, added: 0, failed: [] as string[] };
  const results = await Promise.all(NOTICE_SOURCES.map(collectOne));
  return {
    ran: true,
    added: results.reduce((n, r) => n + r.added, 0),
    failed: results.filter((r) => r.error).map((r) => NOTICE_SOURCES.find((s) => s.key === r.source)!.name),
  };
};

// ── Public ───────────────────────────────────────────────────────────────

const listPublished = async (query: Record<string, unknown>) => {
  const audience = oneOf(NOTICE_AUDIENCES, query.audience);
  const type = oneOf(NOTICE_TYPES, query.type);
  const page = pageNo(query.page);
  // Notices with no audience are for everyone.
  const base: FilterQuery<TNotice> = { status: "published", ...(audience && { $or: [{ audiences: audience }, { audiences: { $size: 0 } }] }) };
  const filter = { ...base, ...(type && { type }) };
  const [data, total, types] = await Promise.all([
    NoticeModel.find(filter)
      .select("sourceName title url noticeDate type audiences deadline")
      .sort({ noticeDate: -1, _id: -1 })
      .skip((page - 1) * PAGE)
      .limit(PAGE)
      .lean(),
    NoticeModel.countDocuments(filter),
    NoticeModel.distinct("type", base),
  ]);
  return { data, types, meta: { page, total, totalPages: Math.ceil(total / PAGE) } };
};

// ── Admin ────────────────────────────────────────────────────────────────

const listForAdmin = async (query: Record<string, unknown>) => {
  const status = oneOf(NOTICE_STATUSES, query.status) ?? "pending";
  const page = pageNo(query.page);
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const filter: FilterQuery<TNotice> = {
    status,
    ...(typeof query.source === "string" && query.source && { source: query.source }),
    ...(q && { title: { $regex: escapeRegex(q), $options: "i" } }),
  };
  const [data, total, counts] = await Promise.all([
    NoticeModel.find(filter).sort({ noticeDate: -1, _id: -1 }).skip((page - 1) * PAGE).limit(PAGE).lean(),
    NoticeModel.countDocuments(filter),
    NoticeModel.aggregate<{ _id: TNoticeStatus; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
  ]);
  return {
    data,
    counts: Object.fromEntries(NOTICE_STATUSES.map((s) => [s, counts.find((c) => c._id === s)?.n ?? 0])),
    meta: { page, total, totalPages: Math.ceil(total / PAGE) },
  };
};

const sourceStates = async () => {
  const states = await NoticeSourceModel.find().lean();
  const of = (key: string) => states.find((s) => s.key === key);
  return {
    lastRunAt: of(RUN_KEY)?.lastTriedAt ?? null,
    sources: NOTICE_SOURCES.map((s) => {
      const state = of(s.key);
      const newest = state?.newestNoticeAt;
      return {
        key: s.key,
        name: s.name,
        page: s.page,
        lastOkAt: state?.lastOkAt ?? null,
        lastError: state?.lastError ?? null,
        newestNoticeAt: newest ?? null,
        health: state?.lastError ? "stopped" : !state?.lastOkAt ? "new" : newest && Date.now() - newest.getTime() > KEEP_DAYS * DAY ? "quiet" : "ok",
      };
    }),
    manual: MANUAL_SOURCES,
  };
};

const setStatus = async (ids: string[], status: TNoticeStatus) => {
  const result = await NoticeModel.updateMany(
    { _id: { $in: ids } },
    { $set: { status, autoHidden: false, ...(status === "published" && { publishedAt: new Date() }) } }
  );
  return { changed: result.modifiedCount };
};

type NoticeInput = Pick<TNotice, "title" | "type" | "audiences"> & { deadline?: Date | null };

const update = async (id: string, payload: Partial<NoticeInput>) => {
  if (!Types.ObjectId.isValid(id)) throw new AppError(httpStatus.BAD_REQUEST, "Invalid ID");
  const doc = await NoticeModel.findByIdAndUpdate(id, { $set: payload }, { new: true, runValidators: true });
  if (!doc) throw new AppError(httpStatus.NOT_FOUND, "Notice not found");
  return doc;
};

// For sites the collector cannot read: the admin pastes the official link.
const addManual = async (payload: NoticeInput & { url: string; sourceName: string; noticeDate: Date }) => {
  if (isPrivate(payload.title)) throw new AppError(httpStatus.BAD_REQUEST, "This looks like a notice about one person's passport. It can't be published.");
  if (await NoticeModel.exists({ url: payload.url })) throw new AppError(httpStatus.CONFLICT, "This notice link is already in the list.");
  return NoticeModel.create({ ...payload, key: `manual|${payload.url}`, source: "manual", status: "pending" });
};

export type { TNoticeAudience };
export const noticeService = { collect, listPublished, listForAdmin, sourceStates, setStatus, update, addManual };
