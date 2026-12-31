import { Schema, model } from "mongoose";

// Books that visitors added to "আমার বুকশেলফ" because our list did not have
// them. Once an admin approves one, everybody can pick it.

export const SHELF_GENRES = ["novel", "crime", "kid", "poem", "war", "non", "self", "faith"] as const;
export const SHELF_STATUSES = ["pending", "published", "rejected"] as const;

export interface TShelfBook {
  title: string;
  author: string;
  genre: (typeof SHELF_GENRES)[number];
  key: string; // title and author without case or spacing, so one book is kept once
  times: number; // how often it was added
  status: (typeof SHELF_STATUSES)[number];
}

const schema = new Schema<TShelfBook>(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    author: { type: String, required: true, trim: true, maxlength: 80 },
    genre: { type: String, enum: SHELF_GENRES, required: true },
    key: { type: String, required: true, unique: true },
    times: { type: Number, default: 1 },
    status: { type: String, enum: SHELF_STATUSES, default: "pending" },
  },
  { timestamps: true }
);
schema.index({ status: 1, times: -1 });

export const ShelfBookModel = model<TShelfBook>("ShelfBook", schema);
