import { createHmac, timingSafeEqual } from "crypto";
import httpStatus from "http-status";
import { FilterQuery, Types } from "mongoose";
import config from "../../config";
import AppError from "../../errors/AppError";
import { AdmissionUnitModel } from "../admission/admission.model";
import { CurriculumModel, TCurriculum } from "../curriculum/curriculum.model";
import { NoticeModel, TJobEducation, TNotice } from "../notice/notice.model";
import { dhakaToday, openJobs, QUALIFIES } from "../notice/notice.service";
import { noticeFits } from "./board.match";
import { BoardModel, TBoardAlerts, TOwnExam, TStudyBoard } from "./board.model";
import { ROUTINE, routineFor, TBoardExam } from "./board.routine";

const DAY = 24 * 60 * 60_000;
const MAX_SAVED = 100;

export type NoticeRow = TNotice & { _id: Types.ObjectId };
type Dept = Pick<TCurriculum, "slug" | "department" | "departmentBn" | "years">;

export const dayKey = (d: Date) => d.toISOString().slice(0, 10);
export const todayKey = () => dayKey(dhakaToday());
export const daysUntil = (day: string) => Math.round((Date.parse(day) - Date.parse(todayKey())) / DAY);
// An instant, as a calendar day in Bangladesh.
const dhakaDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(d);
export const bn = (value: number | string) => String(value).replace(/[0-9]/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);

// ── What fits this student ───────────────────────────────────────────────

const PASSED: Record<string, TJobEducation> = {
  ssc: "below-ssc",
  hsc: "ssc",
  madrasa: "ssc",
  diploma: "ssc",
  honours: "hsc",
  degree: "hsc",
  masters: "degree",
};
// The highest exam already passed: a job is shown only if that is enough.
export const educationOf = (p: Pick<TStudyBoard, "level" | "finished">): TJobEducation | undefined =>
  p.level === "done" ? p.finished : p.level && PASSED[p.level];

export const jobsFor = (p: Pick<TStudyBoard, "level" | "finished">): FilterQuery<TNotice> => {
  const education = educationOf(p);
  return { ...openJobs(), education: { $in: education ? QUALIFIES[education] : [] } };
};

const wantsRoutine = (p: Partial<TStudyBoard>) => p.level === ROUTINE.level && p.university === "nu" && p.year === ROUTINE.year;

export const findDepartments = (slugs: string[]) =>
  CurriculumModel.find({ slug: { $in: slugs }, status: "published", isDeleted: false }).select("slug department departmentBn years").lean<Dept[]>();

// Every exam from today on, the nearest first.
export const examsOf = (p: Partial<TStudyBoard>, dept?: Dept | null): TBoardExam[] => {
  const today = todayKey();
  const official = dept && wantsRoutine(p) && !p.hideRoutine ? routineFor(dept) : [];
  const own = (p.ownExams ?? []).map((e): TBoardExam => ({ title: e.title, date: e.date, own: true }));
  return [...official, ...own].filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
};

export interface TDeadline {
  id?: string; // set for circulars and notices, which can be saved
  kind: "job" | "admission" | "notice";
  title: string;
  detail: string;
  date: string;
  link: string;
  saved: boolean;
}

const jobLine = (job: NoticeRow) => {
  const positions = [...(job.details?.positions ?? [])].sort((a, b) => (b.posts ?? 0) - (a.posts ?? 0));
  if (!positions.length) return job.title;
  if (positions.length > 1) return `${positions[0].name}সহ ${bn(positions.length)} ধরনের পদ${job.posts ? `, ${bn(job.posts)} জন` : ""}`;
  return positions[0].posts ? `${positions[0].name}, ${bn(positions[0].posts)} জন` : positions[0].name;
};

export const toDeadline = (n: NoticeRow, saved: boolean): TDeadline => {
  const job = n.type === "job" && n.audiences.includes("job");
  return {
    id: String(n._id),
    kind: job ? "job" : "notice",
    title: job ? n.details?.employer || n.sourceName : n.title,
    detail: job ? jobLine(n) : n.sourceName,
    date: dayKey(n.deadline!),
    link: job ? `/jobs/${n._id}` : n.url,
    saved,
  };
};

const NOTICE_FIELDS = "source sourceName title url noticeDate publishedAt type audiences deadline posts details education";

// One line for each university, for its earliest closing unit.
const admissionDeadlines = async (): Promise<TDeadline[]> => {
  const units = await AdmissionUnitModel.find({ status: "published", applyEnd: { $gte: new Date() } }).sort("applyEnd").select("university applyEnd").lean();
  const first = new Map<string, Date>();
  for (const u of units) if (!first.has(u.university)) first.set(u.university, u.applyEnd);
  return [...first].map(([title, end]) => ({ kind: "admission", title, detail: "ভর্তির আবেদন", date: dhakaDay(end), link: "/tools/admission-eligibility", saved: false }));
};

const deadlinesOf = async (p: Partial<TStudyBoard>) => {
  const saved = p.saved ?? [];
  const [mine, jobs, admission] = await Promise.all([
    saved.length
      ? NoticeModel.find({ _id: { $in: saved }, status: "published", deadline: { $gte: dhakaToday() } }).select(NOTICE_FIELDS).lean<NoticeRow[]>()
      : [],
    p.interests?.includes("job")
      ? NoticeModel.find({ ...jobsFor(p), deadline: { $gte: dhakaToday() }, _id: { $nin: saved } }).sort({ deadline: 1, _id: -1 }).limit(4).select(NOTICE_FIELDS).lean<NoticeRow[]>()
      : [],
    p.interests?.includes("admission") ? admissionDeadlines() : [],
  ]);
  return [...mine.map((n) => toDeadline(n, true)), ...jobs.map((n) => toDeadline(n, false)), ...admission.slice(0, 4)]
    .sort((a, b) => a.date.localeCompare(b.date) || Number(b.saved) - Number(a.saved));
};

const noticesOf = async (p: Partial<TStudyBoard>) => {
  const since = new Date(Date.now() - 45 * DAY);
  if (p.level === "done") {
    // Recruitment exams and results.
    return p.interests?.includes("job")
      ? NoticeModel.find({ status: "published", audiences: "job", type: { $ne: "job" }, noticeDate: { $gte: since } }).sort({ noticeDate: -1, _id: -1 }).limit(4).select(NOTICE_FIELDS).lean<NoticeRow[]>()
      : [];
  }
  if (!p.level) return [];
  const rows = await NoticeModel.find({ status: "published", audiences: { $ne: "job" }, noticeDate: { $gte: since } })
    .sort({ noticeDate: -1, _id: -1 })
    .limit(400)
    .select(NOTICE_FIELDS)
    .lean<NoticeRow[]>();
  return rows.filter((n) => noticeFits(p, n)).slice(0, 4);
};

// ── The student's board ──────────────────────────────────────────────────

const find = (userId: string) => BoardModel.findOne({ user: userId }).lean<TStudyBoard | null>();

const getBoard = async (userId: string) => {
  const p: Partial<TStudyBoard> = (await find(userId)) ?? new BoardModel({ user: userId }).toObject();
  const [depts, deadlines, notices] = await Promise.all([p.department ? findDepartments([p.department]) : [], deadlinesOf(p), noticesOf(p)]);
  const dept = depts[0];
  const official = dept && wantsRoutine(p) ? routineFor(dept) : [];
  return {
    ready: !!p.level,
    study: {
      level: p.level,
      university: p.university,
      department: p.department,
      departmentBn: dept?.departmentBn,
      year: p.year,
      board: p.board,
      finished: p.finished,
      interests: p.interests ?? [],
    },
    education: educationOf(p),
    ownExams: p.ownExams ?? [],
    hideRoutine: !!p.hideRoutine,
    alerts: p.alerts,
    emailOn: p.emailOn !== false,
    exams: examsOf(p, dept),
    // Offered while the exam is still running; `found` is false for the
    // departments whose codes we do not have.
    routine: wantsRoutine(p) && todayKey() <= "2027-02-11" ? { label: ROUTINE.label, notice: ROUTINE.notice, time: ROUTINE.time, found: official.length > 0 } : null,
    deadlines,
    notices: notices.map((n) => ({ _id: n._id, title: n.title, url: n.url, sourceName: n.sourceName, noticeDate: n.noticeDate, type: n.type })),
  };
};

const patch = (userId: string, update: Record<string, unknown>) =>
  BoardModel.updateOne({ user: userId }, update, { upsert: true, runValidators: true, setDefaultsOnInsert: true });

export type StudyInput = Pick<TStudyBoard, "level" | "university" | "department" | "year" | "board" | "finished" | "interests">;

const saveStudy = async (userId: string, input: StudyInput) => {
  if (input.department && !(await CurriculumModel.exists({ slug: input.department, status: "published", isDeleted: false }))) {
    throw new AppError(httpStatus.BAD_REQUEST, "এই বিষয়টা পাওয়া গেল না। আবার বেছে নাও।");
  }
  // Answers that no longer apply (a department after switching to HSC) go away.
  const { interests, ...rest } = input;
  const keys = ["level", "university", "department", "year", "board", "finished"] as const;
  const gone = keys.filter((k) => rest[k] === undefined);
  const before = await find(userId);
  const moved = !before || keys.some((k) => before[k] !== rest[k]);
  await patch(userId, {
    $set: { ...Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)), interests, ...(moved && { hideRoutine: false, noticesSince: new Date() }) },
    ...(gone.length && { $unset: Object.fromEntries(gone.map((k) => [k, 1])) }),
  });
  return getBoard(userId);
};

const saveExams = async (userId: string, input: { ownExams: TOwnExam[]; hideRoutine: boolean }) => {
  const ownExams = input.ownExams.filter((e) => e.date >= todayKey()).sort((a, b) => a.date.localeCompare(b.date));
  await patch(userId, { $set: { ownExams, hideRoutine: input.hideRoutine } });
  return getBoard(userId);
};

const saveAlerts = async (userId: string, input: { alerts: TBoardAlerts; emailOn: boolean }) => {
  const before = await find(userId);
  // Switched on again: only what is published from now on.
  const restarted = input.emailOn && input.alerts.notices && before && (!before.emailOn || !before.alerts?.notices);
  await patch(userId, { $set: { ...input, ...(restarted && { noticesSince: new Date() }) } });
  return getBoard(userId);
};

const savedIds = async (userId: string) => ((await find(userId))?.saved ?? []).map(String);

const save = async (userId: string, noticeId: string) => {
  if (!(await NoticeModel.exists({ _id: noticeId, status: "published" }))) throw new AppError(httpStatus.NOT_FOUND, "এটা আর পাওয়া যাচ্ছে না");
  const current = await savedIds(userId);
  if (!current.includes(noticeId)) {
    // The oldest falls off the end; by then its last date is long past.
    const saved = [...current, noticeId].slice(-MAX_SAVED).map((id) => new Types.ObjectId(id));
    await patch(userId, { $set: { saved } });
  }
  return savedIds(userId);
};

const unsave = async (userId: string, noticeId: string) => {
  await BoardModel.updateOne({ user: userId }, { $pull: { saved: new Types.ObjectId(noticeId) } });
  return savedIds(userId);
};

// ── Stopping the emails from a link, without logging in ──────────────────

export const mailToken = (userId: string) => createHmac("sha256", String(config.jwt_access_secret)).update(`board-mail:${userId}`).digest("hex").slice(0, 32);

const stopEmails = async (userId: string, token: string) => {
  const expected = Buffer.from(mailToken(userId));
  const given = Buffer.from(token);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) throw new AppError(httpStatus.BAD_REQUEST, "লিংকটা ঠিক নেই। লগইন করে আমার বোর্ড থেকে বন্ধ করো।");
  await BoardModel.updateOne({ user: userId }, { $set: { emailOn: false } });
  return null;
};

export const boardService = { getBoard, saveStudy, saveExams, saveAlerts, savedIds, save, unsave, stopEmails };
