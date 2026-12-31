import httpStatus from "http-status";
import { FilterQuery } from "mongoose";
import AppError from "../../errors/AppError";
import { escapeRegex, pageMeta, pageParams } from "../../utils/content";
import { sortOf, statusCounts, TEXT_ORDER } from "../../utils/listSort";
import { SHELF_GENRES, SHELF_STATUSES, ShelfBookModel, TShelfBook } from "./shelfBook.model";

type Query = Record<string, unknown>;
export type ShelfBookInput = Pick<TShelfBook, "title" | "author" | "genre">;

const oneOf = <T extends string>(list: readonly T[], value: unknown) => list.find((item) => item === value);
// Letters, vowel signs and digits only: "Deep  Work" and "deep-work" are one book.
const flat = (text: string) => text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
const keyOf = ({ title, author }: Pick<TShelfBook, "title" | "author">) => `${flat(title) || title}|${flat(author) || author}`;

const isDuplicate = (error: unknown) => (error as { code?: number })?.code === 11000;

const list = () =>
  ShelfBookModel.find({ status: "published" }, { title: 1, author: 1, genre: 1, _id: 0 }).sort({ times: -1, title: 1 }).limit(10_000).lean();

// The same book again only counts up: the admin sees what many people miss.
const add = async (input: ShelfBookInput) => {
  const key = keyOf(input);
  const save = () => ShelfBookModel.updateOne({ key }, { $inc: { times: 1 }, $setOnInsert: { ...input, key, status: "pending" } }, { upsert: true });
  // Two people adding a new book at the same moment: the second one counts up.
  await save().catch((error) => (isDuplicate(error) ? save() : Promise.reject(error)));
  return null;
};

const SORT = { title: "title", author: "author", times: "times", createdAt: "createdAt" };

const adminList = async (query: Query) => {
  const { page, limit, skip } = pageParams(query, 20, 100);
  const status = oneOf(SHELF_STATUSES, query.status) ?? "pending";
  const genre = oneOf(SHELF_GENRES, query.genre);
  const q = typeof query.q === "string" ? escapeRegex(query.q.trim().slice(0, 100)) : "";
  const filter: FilterQuery<TShelfBook> = {
    status,
    ...(genre && { genre }),
    ...(q && { $or: ["title", "author"].map((f) => ({ [f]: { $regex: q, $options: "i" } })) }),
  };
  const [data, total, counts] = await Promise.all([
    ShelfBookModel.find(filter).collation(TEXT_ORDER).sort(sortOf(query, SORT, { times: -1, _id: -1 })).skip(skip).limit(limit).lean(),
    ShelfBookModel.countDocuments(filter),
    statusCounts(ShelfBookModel, filter),
  ]);
  return { data, counts: { pending: 0, published: 0, rejected: 0, ...counts }, meta: pageMeta(total, page, limit) };
};

// The admin can fix the spelling or the shelf while approving.
const review = async (id: string, input: ShelfBookInput & Pick<TShelfBook, "status">) => {
  try {
    const book = await ShelfBookModel.findByIdAndUpdate(id, { $set: { ...input, key: keyOf(input) } }, { new: true });
    if (!book) throw new AppError(httpStatus.NOT_FOUND, "Book not found");
    return { _id: book._id };
  } catch (error) {
    if (isDuplicate(error)) throw new AppError(httpStatus.CONFLICT, "This book is already in the list. Reject this one.");
    throw error;
  }
};

export const shelfBookService = { list, add, adminList, review };
