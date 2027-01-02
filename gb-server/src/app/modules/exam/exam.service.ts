import httpStatus from "http-status";
import { FilterQuery, Types } from "mongoose";
import AppError from "../../errors/AppError";
import { pageMeta, pageParams, uniqueSlug } from "../../utils/content";
import { sortOf, statusCounts } from "../../utils/listSort";
import { buildTextFilter } from "../../utils/searchText";
import { EXAM_STATUSES, ExamAttemptModel, ExamMistakeModel, ExamPaperModel, ExamQuestionModel, SUBJECTS, TExamPaper, TExamQuestion } from "./exam.model";

type Query = Record<string, unknown>;
type WithId<T> = T & { _id: Types.ObjectId };
export type PaperInput = Omit<TExamPaper, "slug" | "date"> & { date: Date };
export type QuestionInput = Pick<TExamQuestion, "no" | "subject" | "text" | "options" | "answer" | "why" | "figure">;

const MAX_REPORTS = 20;
const fail = (message: string, status: number = httpStatus.BAD_REQUEST) => new AppError(status, message);
const notFound = (what = "প্রশ্নপত্রটা খুঁজে পাওয়া যায়নি।") => fail(what, httpStatus.NOT_FOUND);

type Ready = { ready: number; subjects: { subject: string; count: number }[] };
const publicPaper = (p: WithId<TExamPaper>, ready: number) => ({
  _id: p._id, slug: p.slug, exam: p.exam, title: p.title, date: p.date, minutes: p.minutes, total: p.total, negative: p.negative, ready,
});
const publicQuestion = (q: WithId<TExamQuestion>) => ({
  _id: q._id, no: q.no, subject: q.subject, text: q.text, options: q.options, answer: q.answer, why: q.why, ...(q.figure && { figure: q.figure }),
});

const readyCounts = async () => {
  // Subjects come in the order the real paper has them.
  const rows = await ExamQuestionModel.aggregate<{ _id: Types.ObjectId } & Ready>([
    { $match: { status: "published" } },
    { $group: { _id: { paper: "$paper", subject: "$subject" }, count: { $sum: 1 }, first: { $min: "$no" } } },
    { $sort: { first: 1 } },
    { $group: { _id: "$_id.paper", ready: { $sum: "$count" }, subjects: { $push: { subject: "$_id.subject", count: "$count" } } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r]));
};

// ── Everyone ─────────────────────────────────────────────────────────────

const list = async () => {
  const [papers, ready] = await Promise.all([ExamPaperModel.find({ status: "published" }).sort({ date: -1 }).lean(), readyCounts()]);
  return papers.map((p) => {
    const r = ready.get(String(p._id));
    return { ...publicPaper(p, r?.ready ?? 0), subjects: r?.subjects ?? [] };
  });
};

const getOne = async (slug: string) => {
  const paper = await ExamPaperModel.findOne({ slug, status: "published" }).lean();
  if (!paper) throw notFound();
  const questions = await ExamQuestionModel.find({ paper: paper._id, status: "published" }).sort({ no: 1 }).lean();
  return { paper: publicPaper(paper, questions.length), questions: questions.map(publicQuestion) };
};

const report = async (id: string, text: string) => {
  const done = await ExamQuestionModel.updateOne(
    { _id: id, status: "published" },
    { $push: { reports: { $each: [{ text, at: new Date() }], $slice: -MAX_REPORTS } } },
    { timestamps: false }
  );
  if (!done.matchedCount) throw notFound("প্রশ্নটা খুঁজে পাওয়া যায়নি।");
  return null;
};

// ── A signed-in student ──────────────────────────────────────────────────

const setMistakes = async (user: string, wrong: Types.ObjectId[], right: Types.ObjectId[]) => {
  if (!wrong.length && !right.length) return;
  await ExamMistakeModel.bulkWrite(
    [
      ...wrong.map((question) => ({ updateOne: { filter: { user: new Types.ObjectId(user), question }, update: { $setOnInsert: { user: new Types.ObjectId(user), question } }, upsert: true } })),
      ...(right.length ? [{ deleteMany: { filter: { user: new Types.ObjectId(user), question: { $in: right } } } }] : []),
    ],
    { ordered: false }
  );
};

// The score is worked out here, never taken from the phone.
const finish = async (user: string, slug: string, answers: Record<string, number>, seconds: number) => {
  const { paper, questions } = await getOne(slug);
  if (!questions.length) throw notFound();
  const wrong: Types.ObjectId[] = [];
  const right: Types.ObjectId[] = [];
  let outOf = 0;
  for (const q of questions) {
    if (q.answer === null) continue; // nobody can get these right, so they carry no marks
    outOf += 1;
    const chosen = answers[String(q._id)];
    if (chosen === undefined) continue;
    (chosen === q.answer ? right : wrong).push(q._id);
  }
  const attempt = await ExamAttemptModel.create({
    user, paper: paper._id, right: right.length, wrong: wrong.length, blank: outOf - right.length - wrong.length,
    score: right.length - wrong.length * paper.negative, outOf, seconds,
  });
  await setMistakes(user, wrong, right);
  return { _id: attempt._id, right: right.length, wrong: wrong.length, score: attempt.score, outOf };
};

const practise = async (user: string, id: string, chosen: number) => {
  const q = await ExamQuestionModel.findOne({ _id: id, status: "published" }).lean();
  if (!q) throw notFound("প্রশ্নটা খুঁজে পাওয়া যায়নি।");
  if (q.answer !== null) await setMistakes(user, chosen === q.answer ? [] : [q._id], chosen === q.answer ? [q._id] : []);
  return null;
};

const liveMistakes = async (user: string) => {
  const ids = await ExamMistakeModel.find({ user }).distinct("question");
  const papers = await ExamPaperModel.find({ status: "published" }).distinct("_id");
  return { _id: { $in: ids }, paper: { $in: papers }, status: "published" };
};

const mine = async (user: string) => {
  const [attempts, mistakes] = await Promise.all([
    ExamAttemptModel.find({ user }).sort({ createdAt: -1 }).limit(5).populate<{ paper: WithId<TExamPaper> | null }>("paper", "slug title status").lean(),
    liveMistakes(user).then((filter) => ExamQuestionModel.countDocuments(filter)),
  ]);
  return {
    mistakes,
    attempts: attempts
      .filter((a) => a.paper?.status === "published")
      .map((a) => ({ _id: a._id, slug: a.paper!.slug, title: a.paper!.title, score: a.score, outOf: a.outOf, at: (a as unknown as { createdAt: Date }).createdAt })),
  };
};

const mistakes = async (user: string) => {
  const rows = await ExamQuestionModel.find(await liveMistakes(user)).sort({ paper: 1, no: 1 }).limit(200).populate<{ paper: WithId<TExamPaper> }>("paper", "title").lean();
  return rows.map((q) => ({ ...publicQuestion(q as unknown as WithId<TExamQuestion>), from: q.paper.title }));
};

// ── Admin ────────────────────────────────────────────────────────────────

const adminPapers = async () => {
  const [papers, rows] = await Promise.all([
    ExamPaperModel.find().sort({ date: -1 }).lean(),
    ExamQuestionModel.aggregate<{ _id: Types.ObjectId; added: number; ready: number; reported: number }>([
      { $group: { _id: "$paper", added: { $sum: 1 }, ready: { $sum: { $cond: [{ $eq: ["$status", "published"] }, 1, 0] } }, reported: { $sum: { $cond: [{ $gt: [{ $size: "$reports" }, 0] }, 1, 0] } } } },
    ]),
  ]);
  const counts = new Map(rows.map((r) => [String(r._id), r]));
  return papers.map((p) => {
    const c = counts.get(String(p._id));
    return { ...publicPaper(p, c?.ready ?? 0), status: p.status, added: c?.added ?? 0, reported: c?.reported ?? 0 };
  });
};

const savePaper = async (id: string | undefined, input: PaperInput, slugSource: string) => {
  if (!id) return ExamPaperModel.create({ ...input, slug: await uniqueSlug(ExamPaperModel, slugSource) });
  const paper = await ExamPaperModel.findByIdAndUpdate(id, input, { new: true, runValidators: true });
  if (!paper) throw fail("Paper not found", httpStatus.NOT_FOUND);
  return paper;
};

const adminQuestions = async (paper: string, query: Query) => {
  const { page, limit, skip } = pageParams(query, 25, 100);
  const filter: FilterQuery<TExamQuestion> = { paper: new Types.ObjectId(paper), ...buildTextFilter(query.q, ["text", "options", "why"]) };
  const subject = SUBJECTS.find((s) => s === query.subject);
  if (subject) filter.subject = subject;
  if (query.reported === "1") filter["reports.0"] = { $exists: true };
  const counts = await statusCounts(ExamQuestionModel, filter);
  const status = EXAM_STATUSES.find((s) => s === query.status);
  if (status) filter.status = status;
  const [data, total] = await Promise.all([
    ExamQuestionModel.find(filter).sort(sortOf(query, { no: "no", subject: "subject" }, { no: 1 })).skip(skip).limit(limit).populate("checkedBy", "name").lean(),
    ExamQuestionModel.countDocuments(filter),
  ]);
  return { data, counts, meta: pageMeta(total, page, limit) };
};

const addQuestions = async (paper: string, questions: QuestionInput[]) => {
  const found = await ExamPaperModel.findById(paper).lean();
  if (!found) throw fail("Paper not found", httpStatus.NOT_FOUND);
  const numbers = questions.map((q) => q.no);
  const twice = numbers.find((no, i) => numbers.indexOf(no) !== i);
  if (twice) throw fail(`Question ${twice} is in the list twice.`);
  const past = numbers.find((no) => no > found.total);
  if (past) throw fail(`This paper has ${found.total} questions, so there is no question ${past}.`);
  const taken = await ExamQuestionModel.find({ paper, no: { $in: numbers } }).distinct("no");
  if (taken.length) throw fail(`Already added: question ${taken.join(", ")}.`, httpStatus.CONFLICT);
  // Always hidden at first: someone checks each answer before students see it.
  await ExamQuestionModel.insertMany(questions.map((q) => ({ ...q, paper, status: "draft" })));
  return { added: questions.length };
};

const updateQuestion = async (admin: string, id: string, input: Partial<QuestionInput> & { status?: TExamQuestion["status"]; clearReports?: boolean }) => {
  const q = await ExamQuestionModel.findById(id);
  if (!q) throw fail("Question not found", httpStatus.NOT_FOUND);
  const { clearReports, ...fields } = input;
  if (fields.no !== undefined && fields.no !== q.no && (await ExamQuestionModel.exists({ paper: q.paper, no: fields.no }))) {
    throw fail(`This paper already has a question ${fields.no}.`, httpStatus.CONFLICT);
  }
  Object.assign(q, fields);
  if (clearReports) q.reports = [];
  if (q.answer !== null && q.answer >= q.options.length) throw fail("Choose which option is right.");
  if (q.status === "published") {
    if (!q.why) throw fail(q.answer === null ? "Explain why no option is right, then publish." : "Write a short explanation, then publish.");
    q.checkedBy = new Types.ObjectId(admin);
    q.checkedAt = new Date();
  }
  await q.save();
  return q;
};

// Only hidden questions can be deleted: hide a published one first.
const removeQuestion = async (id: string) => {
  const done = await ExamQuestionModel.deleteOne({ _id: id, status: "draft" });
  if (!done.deletedCount) throw fail("Hide this question first, then delete it.", httpStatus.CONFLICT);
  await ExamMistakeModel.deleteMany({ question: id });
  return null;
};

export const examService = { list, getOne, report, finish, practise, mine, mistakes, adminPapers, savePaper, adminQuestions, addQuestions, updateQuestion, removeQuestion };
