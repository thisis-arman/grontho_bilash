import { sortOf, statusCounts, TEXT_ORDER } from "../../utils/listSort";
import httpStatus from "http-status";
import { FilterQuery, Types } from "mongoose";
import AppError from "../../errors/AppError";
import { escapeRegex, pageMeta, pageParams } from "../../utils/content";
import { readSource } from "./notice.collector";
import {
  JOB_EDUCATION,
  JOB_SECTORS,
  NOTICE_AUDIENCES,
  NOTICE_STATUSES,
  NOTICE_TYPES,
  NoticeModel,
  NoticeSourceModel,
  TJobEducation,
  TNotice,
  TNoticeAudience,
  TNoticeStatus,
} from "./notice.model";
import { isPrivate, sortJobNotice, sortNotice } from "./notice.sort";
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
    const first = !(await NoticeSourceModel.exists({ key: source.key, lastOkAt: { $ne: null } }));
    const rows = await readSource(source, first);
    const jobType = (title: string) => (source.reader === "brac" ? "job" : sortJobNotice(title));
    const fresh = rows.filter(
      (r) =>
        now.getTime() - r.date.getTime() < KEEP_DAYS * DAY &&
        !isPrivate(r.title) &&
        (!source.jobsOnly || jobType(r.title)) &&
        (!r.deadline || r.deadline.getTime() > now.getTime() - DAY)
    );
    let added = 0;
    if (fresh.length) {
      const result = await NoticeModel.bulkWrite(
        fresh.map((r) => {
          const { office, type, audiences } = source.jobsOnly
            ? { office: false, type: jobType(r.title)!, audiences: ["job" as TNoticeAudience] }
            : sortNotice(r.title, source.audience);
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
                  deadline: r.deadline ?? null,
                  sector: source.sector ?? null,
                  education: r.education ?? [],
                  details: r.details ?? null,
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
      // Jobs saved before the site's own facts were read get them now, unless
      // an admin has already typed some in.
      const facts = fresh.filter((r) => r.details);
      if (facts.length) {
        await NoticeModel.bulkWrite(
          facts.map((r) => ({
            updateOne: {
              filter: { key: `${source.key}|${r.url}`, details: null, "education.0": { $exists: false } },
              update: { $set: { details: r.details, education: r.education ?? [] } },
            },
          })),
          { ordered: false }
        );
      }
    }
    // BRAC sometimes moves a last date after posting. Its own list is right.
    const dated = rows.filter((r) => r.deadline);
    if (dated.length) {
      await NoticeModel.bulkWrite(
        dated.map((r) => ({ updateOne: { filter: { key: `${source.key}|${r.url}`, deadline: { $ne: r.deadline } }, update: { $set: { deadline: r.deadline } } } })),
        { ordered: false }
      );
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
    const lastError = e.cause?.code ?? e.message;
    await NoticeSourceModel.updateOne({ key: source.key }, { $set: { lastTriedAt: now, lastError } }, { upsert: true });
    return { source: source.key, added: 0, error: lastError };
  }
};

const AT_ONCE = 16;
const START_WITHIN_MS = 40_000; // the hosting plan stops a request after a minute

// Checks every source, `AT_ONCE` at a time. Skipped when the last check began less than
// `minGapMs` ago, so a timer and a button press cannot run it twice.
const collect = async (minGapMs: number) => {
  const now = new Date();
  await NoticeSourceModel.updateOne({ key: RUN_KEY }, { $setOnInsert: { key: RUN_KEY } }, { upsert: true });
  const started = await NoticeSourceModel.updateOne(
    { key: RUN_KEY, $or: [{ lastTriedAt: null }, { lastTriedAt: { $lt: new Date(now.getTime() - minGapMs) } }] },
    { $set: { lastTriedAt: now } }
  );
  if (!started.modifiedCount) return { ran: false, added: 0, failed: [] as string[] };
  // Longest unchecked first, so sites skipped for lack of time go first next time.
  const states = await NoticeSourceModel.find({}, { key: 1, lastTriedAt: 1 }).lean();
  const tried = new Map(states.map((s) => [s.key, s.lastTriedAt?.getTime() ?? 0]));
  const queue = [...NOTICE_SOURCES].sort((a, b) => (tried.get(a.key) ?? 0) - (tried.get(b.key) ?? 0));
  const results: Awaited<ReturnType<typeof collectOne>>[] = [];
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      while (queue.length && Date.now() - now.getTime() < START_WITHIN_MS) results.push(await collectOne(queue.shift()!));
    })
  );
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
  // Notices with no audience are for everyone. Job circulars have their own
  // page, so the full list leaves them out.
  const base: FilterQuery<TNotice> = {
    status: "published",
    ...(audience ? { $or: [{ audiences: audience }, { audiences: { $size: 0 } }] } : { audiences: { $ne: ["job"] } }),
  };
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

// The levels a person with this education can apply with: someone with HSC can
// also take a job that asks for SSC.
export const QUALIFIES: Record<TJobEducation, TJobEducation[]> = {
  "below-ssc": ["below-ssc"],
  ssc: ["ssc", "below-ssc"],
  hsc: ["hsc", "ssc", "below-ssc"],
  diploma: ["diploma", "ssc", "below-ssc"],
  degree: ["degree", "hsc", "ssc", "below-ssc"],
  masters: ["masters", "degree", "hsc", "ssc", "below-ssc"],
};

// Deadlines are stored as midnight UTC of a Dhaka calendar day.
export const dhakaToday = () => new Date(`${new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(Date.now())}T00:00:00Z`);

export const openJobs = (): FilterQuery<TNotice> => ({
  status: "published",
  audiences: "job",
  type: "job",
  $or: [{ deadline: { $gte: dhakaToday() } }, { deadline: null, noticeDate: { $gte: new Date(Date.now() - KEEP_DAYS * DAY) } }],
});

// Job circulars (view "open") and recruitment exams and results ("exams").
// A circular leaves the list the day after its last date; one whose last date
// nobody has entered yet leaves after KEEP_DAYS.
const listJobs = async (query: Record<string, unknown>) => {
  const sector = oneOf(JOB_SECTORS, query.sector);
  const education = oneOf(JOB_EDUCATION, query.education);
  const exams = query.view === "exams";
  const page = pageNo(query.page);
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 80) : "";
  const base: FilterQuery<TNotice> = exams ? { status: "published", audiences: "job", type: { $ne: "job" } } : openJobs();
  const search = q && { $and: [{ $or: ["title", "sourceName", "details.employer", "details.positions.name"].map((field) => ({ [field]: { $regex: escapeRegex(q.normalize("NFC")), $options: "i" } })) }] };
  const narrowed = { ...base, ...search, ...(education && !exams && { education: { $in: QUALIFIES[education] } }) };
  const filter = { ...narrowed, ...(sector && { sector }) };
  const [data, total, sectors, levels, unsorted] = await Promise.all([
    NoticeModel.aggregate([
      { $match: filter },
      { $addFields: { undated: { $cond: [{ $ifNull: ["$deadline", false] }, 0, 1] } } },
      { $sort: query.sort !== "new" && !exams ? { undated: 1, deadline: 1, _id: -1 } : { noticeDate: -1, _id: -1 } },
      { $skip: (page - 1) * PAGE },
      { $limit: PAGE },
      { $project: { sourceName: 1, title: 1, url: 1, noticeDate: 1, type: 1, deadline: 1, sector: 1, education: 1, posts: 1, details: 1 } },
    ]),
    NoticeModel.countDocuments(filter),
    NoticeModel.aggregate<{ _id: string | null; n: number }>([{ $match: narrowed }, { $group: { _id: "$sector", n: { $sum: 1 } } }]),
    NoticeModel.distinct("education", base),
    // Left out by the education filter only because nobody has typed it in yet.
    education && !exams ? NoticeModel.countDocuments({ ...base, ...search, ...(sector && { sector }), "education.0": { $exists: false } }) : 0,
  ]);
  return {
    data,
    counts: Object.fromEntries(JOB_SECTORS.map((s) => [s, sectors.find((c) => c._id === s)?.n ?? 0])),
    all: sectors.reduce((n, c) => n + c.n, 0),
    education: levels,
    unsorted,
    meta: { page, total, totalPages: Math.ceil(total / PAGE) },
  };
};

// One circular. It stays readable after its last date, for people with the link.
const getJob = async (id: string) => {
  const job =
    Types.ObjectId.isValid(id) &&
    (await NoticeModel.findOne({ _id: id, status: "published", audiences: "job", type: "job" })
      .select("sourceName title url noticeDate type deadline sector education posts details")
      .lean());
  if (!job) throw new AppError(httpStatus.NOT_FOUND, "Job not found");
  return job;
};

// ── Admin ────────────────────────────────────────────────────────────────

const ADMIN_SORT = { title: "title", sourceName: "sourceName", type: "type", noticeDate: "noticeDate", deadline: "deadline" };

const listForAdmin = async (query: Record<string, unknown>) => {
  const status = oneOf(NOTICE_STATUSES, query.status) ?? "pending";
  const type = oneOf(NOTICE_TYPES, query.type);
  const audience = oneOf(NOTICE_AUDIENCES, query.audience);
  const { page, limit, skip } = pageParams(query, PAGE, 100);
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const filter: FilterQuery<TNotice> = {
    status,
    ...(typeof query.source === "string" && query.source && { source: query.source }),
    ...(type && { type }),
    ...(audience && { audiences: audience }),
    ...(q && { title: { $regex: escapeRegex(q), $options: "i" } }),
  };
  const sort = sortOf(query, ADMIN_SORT, { noticeDate: -1, _id: -1 });
  const [data, total, counts] = await Promise.all([
    // Notices with no last date always go to the end of that column.
    NoticeModel.aggregate<TNotice>([
      { $match: filter },
      ...(sort.deadline ? [{ $addFields: { noDeadline: { $eq: [{ $ifNull: ["$deadline", null] }, null] } } }] : []),
      { $sort: { ...(sort.deadline && { noDeadline: 1 as const }), ...sort } },
      { $skip: skip },
      { $limit: limit },
      { $project: { noDeadline: 0 } },
    ]).collation(TEXT_ORDER),
    NoticeModel.countDocuments(filter),
    statusCounts(NoticeModel, filter),
  ]);
  return {
    data,
    counts: Object.fromEntries(NOTICE_STATUSES.map((s) => [s, counts[s] ?? 0])),
    meta: pageMeta(total, page, limit),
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

type NoticeInput = Pick<TNotice, "title" | "type" | "audiences" | "sector" | "education" | "posts" | "details"> & { deadline?: Date | null };

// The total is added up from the posts, so the two can never disagree.
const withTotal = <T extends Partial<NoticeInput>>(payload: T): T => {
  const positions = payload.details?.positions ?? [];
  if (!positions.length || !positions.every((p) => p.posts)) return payload;
  return { ...payload, posts: positions.reduce((n, p) => n + p.posts!, 0) };
};

const update = async (id: string, payload: Partial<NoticeInput>) => {
  if (!Types.ObjectId.isValid(id)) throw new AppError(httpStatus.BAD_REQUEST, "Invalid ID");
  const doc = await NoticeModel.findByIdAndUpdate(id, { $set: withTotal(payload) }, { new: true, runValidators: true });
  if (!doc) throw new AppError(httpStatus.NOT_FOUND, "Notice not found");
  return doc;
};

// For sites the collector cannot read: the admin pastes the official link.
const addManual = async (payload: NoticeInput & { url: string; sourceName: string; noticeDate: Date }) => {
  if (isPrivate(payload.title)) throw new AppError(httpStatus.BAD_REQUEST, "This looks like a notice about one person's passport. It can't be published.");
  if (await NoticeModel.exists({ url: payload.url })) throw new AppError(httpStatus.CONFLICT, "This notice link is already in the list.");
  return NoticeModel.create({ ...withTotal(payload), key: `manual|${payload.url}`, source: "manual", status: "pending" });
};

export type { TNoticeAudience };
export const noticeService = { collect, listPublished, listJobs, getJob, listForAdmin, sourceStates, setStatus, update, addManual };
