import { Schema, Types, model } from "mongoose";
import { IArea } from "../../utils/area";

// "বই চাই": a student posts a book they can't find. Others who need it join
// the same post, and a seller answers by listing the book in the shop.

export const REQUEST_KINDS = ["hsc", "honours", "job", "other"] as const;
export const REQUEST_STATUSES = ["pending", "published", "rejected", "closed"] as const;

// A published post leaves the board by itself after this many days.
export const REQUEST_DAYS = 45;

export interface TBookRequest {
  user: Types.ObjectId;
  title: string;
  author?: string; // author or edition, as the student wrote it
  kind: (typeof REQUEST_KINDS)[number];
  maxPrice: number;
  area: IArea;
  status: (typeof REQUEST_STATUSES)[number];
  rejectReason?: string;
  publishedAt?: Date | null;
  joined: Types.ObjectId[]; // others who need the same book
  offers: Types.ObjectId[]; // listings that answer it
}

const schema = new Schema<TBookRequest>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
    author: { type: String, trim: true, maxlength: 100 },
    kind: { type: String, enum: REQUEST_KINDS, required: true },
    maxPrice: { type: Number, required: true, min: 20, max: 20_000 },
    area: {
      type: new Schema<IArea>(
        { division: { type: String, required: true }, district: { type: String, required: true }, upazila: String },
        { _id: false }
      ),
      required: true,
    },
    status: { type: String, enum: REQUEST_STATUSES, default: "pending" },
    rejectReason: { type: String, trim: true, maxlength: 300 },
    publishedAt: { type: Date, default: null },
    joined: { type: [{ type: Schema.Types.ObjectId, ref: "User" }], default: [] },
    offers: { type: [{ type: Schema.Types.ObjectId, ref: "Product" }], default: [] },
  },
  { timestamps: true }
);
schema.index({ status: 1, publishedAt: -1 });
schema.index({ joined: 1 });

export const BookRequestModel = model<TBookRequest>("BookRequest", schema);
