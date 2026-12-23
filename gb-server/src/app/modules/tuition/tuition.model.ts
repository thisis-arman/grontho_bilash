import { Schema, Types, model } from "mongoose";
import { IArea } from "../../utils/area";

// Tuitions: a parent or student posts that they need a tutor, tutors apply,
// the poster picks one. Phone numbers are "select: false" so no query returns
// one by accident; only tuition.service.ts asks for them, after a choice.

export const TUITION_CLASSES = ["primary", "6", "7", "8", "9", "10", "hsc", "admission", "university", "other"] as const;
export const TUITION_SUBJECTS = [
  "all", "bangla", "english", "math", "higher-math", "science", "physics", "chemistry", "biology", "ict",
  "accounting", "finance", "economics", "bgs", "religion", "ielts", "other",
] as const;
export const TUITION_MODES = ["student-home", "tutor-place", "online"] as const;
export const TUITION_TIMES = ["morning", "afternoon", "evening", "flexible"] as const;
export const TUTOR_PREFERENCES = ["any", "female", "male"] as const;
export const POST_STATUSES = ["pending", "published", "rejected", "closed"] as const;
export const PROFILE_STATUSES = ["pending", "published", "rejected"] as const;
export const REPORT_REASONS = ["asks-money", "fake", "unsafe", "wrong-info", "other"] as const;

// A published post leaves the list by itself after this many days.
export const POST_DAYS = 45;

export interface TTuitionPost {
  poster: Types.ObjectId;
  classLevel: (typeof TUITION_CLASSES)[number];
  subjects: (typeof TUITION_SUBJECTS)[number][];
  mode: (typeof TUITION_MODES)[number];
  area?: IArea | null; // empty only for online tuitions
  daysPerWeek: number;
  time: (typeof TUITION_TIMES)[number];
  pay: number; // taka per month
  tutorPreference: (typeof TUTOR_PREFERENCES)[number];
  note?: string;
  contactNo: string;
  status: (typeof POST_STATUSES)[number];
  rejectReason?: string;
  publishedAt?: Date | null;
  chosen?: Types.ObjectId | null; // the TuitionApplication the poster picked
  invited: Types.ObjectId[]; // tutors the poster asked to apply
}

const area = new Schema<IArea>({ division: String, district: String, upazila: String }, { _id: false });

const postSchema = new Schema<TTuitionPost>(
  {
    poster: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    classLevel: { type: String, enum: TUITION_CLASSES, required: true },
    subjects: { type: [{ type: String, enum: TUITION_SUBJECTS }], required: true },
    mode: { type: String, enum: TUITION_MODES, required: true },
    area: { type: area, default: null },
    daysPerWeek: { type: Number, required: true, min: 1, max: 7 },
    time: { type: String, enum: TUITION_TIMES, default: "flexible" },
    pay: { type: Number, required: true, min: 300, max: 100_000 },
    tutorPreference: { type: String, enum: TUTOR_PREFERENCES, default: "any" },
    note: { type: String, trim: true, maxlength: 300 },
    contactNo: { type: String, required: true, select: false },
    status: { type: String, enum: POST_STATUSES, default: "pending" },
    rejectReason: { type: String, trim: true, maxlength: 300 },
    publishedAt: { type: Date, default: null },
    chosen: { type: Schema.Types.ObjectId, ref: "TuitionApplication", default: null },
    invited: { type: [{ type: Schema.Types.ObjectId, ref: "User" }], default: [] },
  },
  { timestamps: true }
);
postSchema.index({ status: 1, publishedAt: -1 });
postSchema.index({ invited: 1 });
export const TuitionPostModel = model<TTuitionPost>("TuitionPost", postSchema);

export interface TTutorProfile {
  user: Types.ObjectId;
  gender: "female" | "male" | "unsaid";
  institution: string;
  department: string;
  level: string;
  experienceYears: number;
  classes: (typeof TUITION_CLASSES)[number][];
  subjects: (typeof TUITION_SUBJECTS)[number][];
  modes: (typeof TUITION_MODES)[number][];
  area: IArea;
  about?: string;
  contactNo: string;
  listed: boolean; // the tutor wants to be in the public tutor list
  status: (typeof PROFILE_STATUSES)[number]; // only matters for the public list
  rejectReason?: string;
}

const profileSchema = new Schema<TTutorProfile>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    gender: { type: String, enum: ["female", "male", "unsaid"], required: true },
    institution: { type: String, required: true, trim: true, maxlength: 100 },
    department: { type: String, required: true, trim: true, maxlength: 80 },
    level: { type: String, required: true, trim: true, maxlength: 60 },
    experienceYears: { type: Number, required: true, min: 0, max: 40 },
    classes: { type: [{ type: String, enum: TUITION_CLASSES }], default: [] },
    subjects: { type: [{ type: String, enum: TUITION_SUBJECTS }], default: [] },
    modes: { type: [{ type: String, enum: TUITION_MODES }], default: [] },
    area: { type: area, required: true },
    about: { type: String, trim: true, maxlength: 400 },
    contactNo: { type: String, required: true, select: false },
    listed: { type: Boolean, default: false },
    status: { type: String, enum: PROFILE_STATUSES, default: "pending" },
    rejectReason: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true }
);
profileSchema.index({ listed: 1, status: 1, updatedAt: -1 });
export const TutorProfileModel = model<TTutorProfile>("TutorProfile", profileSchema);

export interface TTuitionApplication {
  post: Types.ObjectId;
  tutor: Types.ObjectId;
  message: string;
  createdAt?: Date;
}
const applicationSchema = new Schema<TTuitionApplication>(
  {
    post: { type: Schema.Types.ObjectId, ref: "TuitionPost", required: true },
    tutor: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    message: { type: String, required: true, trim: true, maxlength: 300 },
  },
  { timestamps: true }
);
applicationSchema.index({ post: 1, tutor: 1 }, { unique: true });
export const TuitionApplicationModel = model<TTuitionApplication>("TuitionApplication", applicationSchema);

export interface TTuitionReport {
  post: Types.ObjectId;
  reporter: Types.ObjectId;
  reason: (typeof REPORT_REASONS)[number];
  detail?: string;
}
const reportSchema = new Schema<TTuitionReport>(
  {
    post: { type: Schema.Types.ObjectId, ref: "TuitionPost", required: true },
    reporter: { type: Schema.Types.ObjectId, ref: "User", required: true },
    reason: { type: String, enum: REPORT_REASONS, required: true },
    detail: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true }
);
reportSchema.index({ post: 1, reporter: 1 }, { unique: true });
export const TuitionReportModel = model<TTuitionReport>("TuitionReport", reportSchema);
