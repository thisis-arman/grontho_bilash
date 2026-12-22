import { Schema, model } from "mongoose";

// Who may apply to which university unit. Every rule is copied from the
// university's own circular, and students see a unit only after an admin
// publishes it. GPAs always include the 4th subject.

export const HSC_GROUPS = ["science", "humanities", "business"] as const;
export const HSC_SUBJECTS = ["math", "physics", "chemistry", "biology", "english", "economics", "geography", "psychology"] as const;
export const UNIT_STATUSES = ["draft", "published"] as const;

export type THscGroup = (typeof HSC_GROUPS)[number];
export type THscSubject = (typeof HSC_SUBJECTS)[number];

// "Any one of these HSC subjects, with at least this grade point."
export interface TSubjectNeed {
  anyOf: THscSubject[];
  min: number;
}

export interface TGpaRule {
  groups: THscGroup[];
  minSsc: number;
  minHsc: number;
  minTotal: number;
  needs?: TSubjectNeed[];
}

// Extra conditions of a department inside the unit.
export interface TUnitDepartment {
  name: string;
  groups?: THscGroup[]; // empty: every group
  minSsc?: number;
  minHsc?: number;
  minTotal?: number;
  needs?: TSubjectNeed[];
  note?: string;
}

export interface TAdmissionUnit {
  key: string;
  order: number;
  university: string;
  unit: string;
  covers: string;
  session: string;
  rules: TGpaRule[];
  sscYears: number[]; // empty: the circular names no years
  hscYears: number[];
  applyEnd: Date;
  exam: string;
  fee?: number;
  applyUrl: string;
  circularUrl: string;
  notes: string[];
  departments: TUnitDepartment[];
  checkedAt: Date; // when the rules were last compared with the circular
  status: (typeof UNIT_STATUSES)[number];
}

const need = new Schema<TSubjectNeed>({ anyOf: [{ type: String, enum: HSC_SUBJECTS }], min: { type: Number, required: true } }, { _id: false });
const gpa = { type: Number, min: 0, max: 5 };

const unitSchema = new Schema<TAdmissionUnit>(
  {
    key: { type: String, required: true, unique: true },
    order: { type: Number, required: true },
    university: { type: String, required: true },
    unit: { type: String, required: true },
    covers: { type: String, required: true },
    session: { type: String, required: true },
    rules: [
      new Schema<TGpaRule>(
        {
          groups: [{ type: String, enum: HSC_GROUPS }],
          minSsc: { ...gpa, required: true },
          minHsc: { ...gpa, required: true },
          minTotal: { type: Number, min: 0, max: 10, required: true },
          needs: { type: [need], default: [] },
        },
        { _id: false }
      ),
    ],
    sscYears: { type: [Number], default: [] },
    hscYears: { type: [Number], default: [] },
    applyEnd: { type: Date, required: true },
    exam: { type: String, required: true },
    fee: Number,
    applyUrl: { type: String, required: true },
    circularUrl: { type: String, required: true },
    notes: { type: [String], default: [] },
    departments: [
      new Schema<TUnitDepartment>(
        {
          name: { type: String, required: true },
          groups: { type: [{ type: String, enum: HSC_GROUPS }], default: [] },
          minSsc: gpa,
          minHsc: gpa,
          minTotal: { type: Number, min: 0, max: 10 },
          needs: { type: [need], default: [] },
          note: String,
        },
        { _id: false }
      ),
    ],
    checkedAt: { type: Date, required: true },
    status: { type: String, enum: UNIT_STATUSES, default: "draft", index: true },
  },
  { timestamps: true }
);

export const AdmissionUnitModel = model<TAdmissionUnit>("AdmissionUnit", unitSchema);
