import { Schema, model } from "mongoose";

// Official notices (NU, education boards, BPSC...). The collector saves them
// as "pending"; students only see what an admin has published. GB stores the
// title, date and official link, never a copy of the file.

export const NOTICE_TYPES = ["result", "routine", "form", "admission", "scholarship", "job", "exam", "other"] as const;
export const NOTICE_AUDIENCES = ["ssc", "hsc", "university", "madrasa", "technical", "job"] as const;
export const NOTICE_STATUSES = ["pending", "published", "hidden"] as const;

// Kinds of employer, for the job page's filter.
export const JOB_SECTORS = ["govt", "bank", "ngo", "private", "abroad"] as const;
// The lowest education a job circular accepts.
export const JOB_EDUCATION = ["below-ssc", "ssc", "hsc", "diploma", "degree", "masters"] as const;

export type TJobSector = (typeof JOB_SECTORS)[number];
export type TJobEducation = (typeof JOB_EDUCATION)[number];
export type TNoticeType = (typeof NOTICE_TYPES)[number];
export type TNoticeAudience = (typeof NOTICE_AUDIENCES)[number];
export type TNoticeStatus = (typeof NOTICE_STATUSES)[number];

export interface TNotice {
  key: string; // source + link, so a notice is never saved twice
  source: string; // key from notice.sources.ts, or "manual"
  sourceName: string; // shown to students, in Bangla
  title: string;
  url: string;
  noticeDate: Date; // as printed by the institution
  type: TNoticeType;
  audiences: TNoticeAudience[]; // empty: for everyone
  deadline?: Date | null; // entered by an admin after reading the notice
  // Job circulars only. An admin fills in what the circular says.
  sector?: TJobSector | null;
  education?: TJobEducation[];
  posts?: number | null; // how many people will be hired
  status: TNoticeStatus;
  autoHidden: boolean; // hidden by the sorter (office notices), not by a person
  publishedAt?: Date;
}

const noticeSchema = new Schema<TNotice>(
  {
    key: { type: String, required: true, unique: true },
    source: { type: String, required: true, index: true },
    sourceName: { type: String, required: true, trim: true, maxlength: 80 },
    title: { type: String, required: true, trim: true, maxlength: 600 },
    url: { type: String, required: true, trim: true, maxlength: 1000 },
    noticeDate: { type: Date, required: true },
    type: { type: String, enum: NOTICE_TYPES, default: "other" },
    audiences: { type: [{ type: String, enum: NOTICE_AUDIENCES }], default: [] },
    deadline: { type: Date, default: null },
    sector: { type: String, enum: [...JOB_SECTORS, null], default: null },
    education: { type: [{ type: String, enum: JOB_EDUCATION }], default: [] },
    posts: { type: Number, min: 1, max: 1_000_000, default: null },
    status: { type: String, enum: NOTICE_STATUSES, default: "pending" },
    autoHidden: { type: Boolean, default: false },
    publishedAt: Date,
  },
  { timestamps: true }
);
noticeSchema.index({ status: 1, noticeDate: -1 });

export const NoticeModel = model<TNotice>("Notice", noticeSchema);

// How the last check of each source went, for the admin's "sources" panel.
export interface TNoticeSourceState {
  key: string;
  lastTriedAt?: Date;
  lastOkAt?: Date;
  lastError?: string;
  newestNoticeAt?: Date;
}

export const NoticeSourceModel = model<TNoticeSourceState>(
  "NoticeSource",
  new Schema<TNoticeSourceState>({
    key: { type: String, required: true, unique: true },
    lastTriedAt: Date,
    lastOkAt: Date,
    lastError: String,
    newestNoticeAt: Date,
  })
);
