import { Schema, Types, model } from "mongoose";

// Previous job-exam papers (BCS, NTRCA, ...) that students practise online.
// A question stays hidden until an admin has checked its answer.

export const EXAMS = ["bcs", "ntrca", "primary", "bank", "other"] as const;
export const SUBJECTS = ["bangla", "english", "math", "bangladesh", "world", "gk", "geography", "science", "ict", "mental", "ethics", "other"] as const;
export const EXAM_STATUSES = ["draft", "published"] as const;
type Status = (typeof EXAM_STATUSES)[number];

export interface TExamPaper {
  slug: string;
  exam: (typeof EXAMS)[number];
  title: string;
  date: Date;
  minutes: number;
  total: number; // questions in the real paper
  negative: number; // marks lost for a wrong answer
  status: Status;
}

export interface TExamQuestion {
  paper: Types.ObjectId;
  no: number; // number in the real paper
  subject: (typeof SUBJECTS)[number];
  text: string;
  options: string[];
  answer: number | null; // null: none of the printed options is right
  why: string; // our own explanation
  figure?: string; // one <svg>, for questions that come with a drawing
  status: Status;
  checkedBy?: Types.ObjectId | null;
  checkedAt?: Date | null;
  reports: { text: string; at: Date }[];
}

export interface TExamAttempt {
  user: Types.ObjectId;
  paper: Types.ObjectId;
  right: number;
  wrong: number;
  blank: number;
  score: number;
  outOf: number;
  seconds: number;
}

const paperSchema = new Schema<TExamPaper>(
  {
    slug: { type: String, required: true, unique: true },
    exam: { type: String, enum: EXAMS, required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    date: { type: Date, required: true },
    minutes: { type: Number, required: true, min: 1, max: 600 },
    total: { type: Number, required: true, min: 1, max: 500 },
    negative: { type: Number, required: true, min: 0, max: 1 },
    status: { type: String, enum: EXAM_STATUSES, default: "draft" },
  },
  { timestamps: true }
);

const questionSchema = new Schema<TExamQuestion>(
  {
    paper: { type: Schema.Types.ObjectId, ref: "ExamPaper", required: true },
    no: { type: Number, required: true, min: 1, max: 500 },
    subject: { type: String, enum: SUBJECTS, required: true },
    text: { type: String, required: true, trim: true, maxlength: 1500 },
    options: { type: [String], required: true },
    answer: { type: Number, default: null, min: 0, max: 4 },
    why: { type: String, default: "", trim: true, maxlength: 2000 },
    figure: { type: String, trim: true, maxlength: 12000 },
    status: { type: String, enum: EXAM_STATUSES, default: "draft" },
    checkedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    checkedAt: { type: Date, default: null },
    reports: { type: [new Schema({ text: String, at: Date }, { _id: false })], default: [] },
  },
  { timestamps: true }
);
questionSchema.index({ paper: 1, no: 1 }, { unique: true });

const attemptSchema = new Schema<TExamAttempt>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    paper: { type: Schema.Types.ObjectId, ref: "ExamPaper", required: true },
    right: Number,
    wrong: Number,
    blank: Number,
    score: Number,
    outOf: Number,
    seconds: Number,
  },
  { timestamps: true }
);
attemptSchema.index({ user: 1, createdAt: -1 });

// A question someone got wrong and has not got right since.
const mistakeSchema = new Schema<{ user: Types.ObjectId; question: Types.ObjectId }>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    question: { type: Schema.Types.ObjectId, ref: "ExamQuestion", required: true },
  },
  { timestamps: true }
);
mistakeSchema.index({ user: 1, question: 1 }, { unique: true });

export const ExamPaperModel = model<TExamPaper>("ExamPaper", paperSchema);
export const ExamQuestionModel = model<TExamQuestion>("ExamQuestion", questionSchema);
export const ExamAttemptModel = model<TExamAttempt>("ExamAttempt", attemptSchema);
export const ExamMistakeModel = model("ExamMistake", mistakeSchema);
