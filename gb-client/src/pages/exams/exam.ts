import { bnNumber } from "../../i18n/labels";
import type { ExamPaper, ExamQuestion, QuestionInput } from "../../redux/features/exam/examApi";

export const LETTERS = ["ক", "খ", "গ", "ঘ", "ঙ"];
export type Answers = Record<string, number>;

// ── Marks ────────────────────────────────────────────────────────────────

export interface SubjectScore {
  subject: string;
  right: number;
  wrong: number;
  blank: number;
  score: number;
  outOf: number;
}
// The server works the score out the same way when a test is saved.
// A question with no single right answer carries no marks.
export const scoreOf = (questions: Pick<ExamQuestion, "_id" | "subject" | "answer">[], answers: Answers, negative: number) => {
  const subjects = new Map<string, SubjectScore>();
  const wrongIds: string[] = [];
  for (const q of questions) {
    if (q.answer === null) continue;
    const s = subjects.get(q.subject) ?? { subject: q.subject, right: 0, wrong: 0, blank: 0, score: 0, outOf: 0 };
    subjects.set(q.subject, s);
    s.outOf += 1;
    const chosen = answers[q._id];
    if (chosen === undefined) s.blank += 1;
    else if (chosen === q.answer) s.right += 1;
    else {
      s.wrong += 1;
      wrongIds.push(q._id);
    }
  }
  const bySubject = [...subjects.values()].map((s) => ({ ...s, score: s.right - s.wrong * negative }));
  const sum = (key: "right" | "wrong" | "blank" | "score" | "outOf") => bySubject.reduce((n, s) => n + s[key], 0);
  return { right: sum("right"), wrong: sum("wrong"), blank: sum("blank"), score: sum("score"), outOf: sum("outOf"), lost: sum("wrong") * negative, bySubject, wrongIds };
};

// A paper that is only partly added gets its fair share of the time.
export const minutesFor = (paper: Pick<ExamPaper, "minutes" | "ready" | "total">) => Math.ceil((paper.minutes * Math.min(paper.ready, paper.total)) / paper.total);

export const bnMark = (n: number) => bnNumber(String(Number(n.toFixed(2))).replace("-", "−"));
export const bnMinutes = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${bnNumber(h)} ঘণ্টা`, m && `${bnNumber(m)} মিনিট`].filter(Boolean).join(" ");
};
export const bnClock = (seconds: number) => {
  const two = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(seconds / 3600);
  return bnNumber(`${h ? `${h}:` : ""}${two(Math.floor((seconds % 3600) / 60))}:${two(seconds % 60)}`);
};
export const examDate = (date: string) => new Date(date).toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" }).replace(/,/g, "");

// ── Kept on this phone ───────────────────────────────────────────────────

export interface TestRun {
  startedAt: number;
  // The time it was started with, so adding questions later changes nothing.
  seconds: number;
  answers: Answers;
  at: number;
  finishedAt?: number;
  saved?: boolean;
}
const read = <T,>(key: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null; // Private mode, or someone edited it.
  }
};
const write = (key: string, value: unknown) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or full: it just isn't remembered.
  }
};
export const readPractice = (slug: string) => read<Answers>(`gb-exam-practice:${slug}`) ?? {};
export const writePractice = (slug: string, answers: Answers) => write(`gb-exam-practice:${slug}`, answers);
export const readTest = (slug: string) => read<TestRun>(`gb-exam-test:${slug}`);
export const writeTest = (slug: string, run: TestRun | null) => write(`gb-exam-test:${slug}`, run);

// ── Adding questions in one go (admin) ───────────────────────────────────

const latin = (s: string) => s.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));
const OPTION = /^([কখগঘঙ])\s*[).।]\s*(.*)$/;

// Reads questions pasted in this shape, one after another:
//   ১. question
//   ক) …  খ) …  গ) …  ঘ) …      (one per line)
//   উত্তর: খ                      (or "নেই" when none is right)
//   ব্যাখ্যা: …                   (optional)
//   চিত্র: <svg …>…</svg>         (optional)
export const parseQuestions = (text: string, subject: string): { questions: QuestionInput[]; problems: string[] } => {
  const questions: QuestionInput[] = [];
  const problems: string[] = [];
  let q: QuestionInput | null = null;
  let answered = false;
  let last: "text" | "option" | "why" | "figure" = "text";
  const close = () => {
    if (!q) return;
    if (q.options.length < 2) problems.push(`Question ${q.no}: write at least two options.`);
    if (!answered) problems.push(`Question ${q.no}: the answer line is missing.`);
    else if (q.answer !== null && q.answer >= q.options.length) problems.push(`Question ${q.no}: the answer is not one of the options.`);
    if (questions.some((other) => other.no === q!.no)) problems.push(`Question ${q.no} is in the list twice.`);
    questions.push(q);
  };
  for (const raw of text.normalize("NFC").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const start = /^([০-৯\d]{1,3})\s*[.।)]\s+(.+)$/.exec(line);
    const option = OPTION.exec(line);
    const field = /^(উত্তর|ব্যাখ্যা|চিত্র)\s*[:：]\s*(.*)$/.exec(line.normalize("NFC"));
    // A numbered line inside a question is part of it until its answer is given.
    if (start && (!q || answered)) {
      close();
      q = { no: Number(latin(start[1])), subject, text: start[2], options: [], answer: null, why: "" };
      answered = false;
      last = "text";
    } else if (!q) {
      problems.push(`Start with a question number, like "১. …". Found: ${line.slice(0, 40)}`);
      break;
    } else if (option && !answered) {
      if (LETTERS.indexOf(option[1]) !== q.options.length) problems.push(`Question ${q.no}: option ${option[1]} is out of order.`);
      q.options.push(option[2]);
      last = "option";
    } else if (field?.[1] === "উত্তর") {
      const value = field[2].replace(/[).।\s]+$/, "");
      const at = LETTERS.indexOf(value);
      if (at < 0 && value !== "নেই") problems.push(`Question ${q.no}: write the answer as ক, খ, গ or ঘ, or নেই.`);
      q.answer = at < 0 ? null : at;
      answered = true;
    } else if (field?.[1] === "ব্যাখ্যা") {
      q.why = field[2];
      last = "why";
    } else if (field?.[1] === "চিত্র") {
      q.figure = field[2];
      last = "figure";
    } else if (last === "option") q.options[q.options.length - 1] += ` ${line}`;
    else if (last === "why") q.why += `\n${line}`;
    else if (last === "figure") q.figure += line;
    else q.text += `\n${line}`;
  }
  close();
  return { questions, problems };
};
