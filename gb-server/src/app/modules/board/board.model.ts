import { Schema, Types, model } from "mongoose";

// "আমার বোর্ড": what a student studies and what they want to be told about.
// Everything on the board and in the daily email is chosen from this.

export const LEVELS = ["ssc", "hsc", "madrasa", "diploma", "honours", "degree", "masters", "done"] as const;
export const INTERESTS = ["job", "admission", "tuition", "books", "ielts"] as const;
// Spelled as in notice.sources.ts, so a notice can be matched to its board.
export const BOARDS = ["ঢাকা", "রাজশাহী", "কুমিল্লা", "যশোর", "চট্টগ্রাম", "বরিশাল", "সিলেট", "দিনাজপুর", "ময়মনসিংহ"] as const;
export const FINISHED = ["hsc", "diploma", "degree", "masters"] as const;

export type TLevel = (typeof LEVELS)[number];

export interface TOwnExam {
  title: string;
  date: string; // yyyy-mm-dd, a calendar day in Bangladesh
}

export interface TBoardAlerts {
  exam: boolean;
  deadline: boolean;
  notices: boolean;
  jobs: boolean;
  books: boolean;
}

export interface TStudyBoard {
  user: Types.ObjectId;
  level?: TLevel; // missing until the student has filled in the first screen
  university?: "nu" | "other"; // honours, degree and masters
  department?: string; // curriculum slug, NU honours only
  year?: number; // honours 1-4, degree 1-3
  board?: string; // ssc and hsc
  finished?: (typeof FINISHED)[number]; // level "done": the last exam passed
  interests: (typeof INTERESTS)[number][];
  ownExams: TOwnExam[];
  hideRoutine: boolean; // "this routine is not mine"
  alerts: TBoardAlerts;
  emailOn: boolean;
  saved: Types.ObjectId[]; // notices and circulars, newest last
  sent: string[]; // what has been emailed, so nothing is sent twice
  lastMailDay?: string;
  noticesSince: Date; // notices published before this are not emailed
}

const on = { type: Boolean, default: true };

const boardSchema = new Schema<TStudyBoard>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    level: { type: String, enum: LEVELS },
    university: { type: String, enum: ["nu", "other"] },
    department: { type: String, maxlength: 90 },
    year: { type: Number, min: 1, max: 4 },
    board: { type: String, enum: BOARDS },
    finished: { type: String, enum: FINISHED },
    interests: { type: [{ type: String, enum: INTERESTS }], default: [] },
    ownExams: {
      type: [new Schema<TOwnExam>({ title: { type: String, required: true, maxlength: 100 }, date: { type: String, required: true } }, { _id: false })],
      default: [],
    },
    hideRoutine: { type: Boolean, default: false },
    // New job circulars are off until the student asks for them.
    alerts: { exam: on, deadline: on, notices: on, jobs: { type: Boolean, default: false }, books: on },
    emailOn: on,
    saved: { type: [Schema.Types.ObjectId], default: [] },
    sent: { type: [String], default: [] },
    lastMailDay: String,
    noticesSince: { type: Date, default: Date.now },
  },
  { timestamps: true }
);
boardSchema.index({ emailOn: 1, lastMailDay: 1 });

export const BoardModel = model<TStudyBoard>("StudyBoard", boardSchema);
