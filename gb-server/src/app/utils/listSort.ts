import type { Model } from "mongoose";

// Sorting for the admin tables. A column can only be sorted if it is named
// here, so nothing from the URL ever reaches the database as a field name.

type Dir = 1 | -1;

export const sortOf = (query: Record<string, unknown>, columns: Record<string, string>, fallback: Record<string, Dir>): Record<string, Dir> => {
  const key = typeof query.sort === "string" ? query.sort : "";
  if (!Object.prototype.hasOwnProperty.call(columns, key)) return fallback;
  // _id keeps the order steady between pages when values are equal.
  return { [columns[key]]: query.dir === "asc" ? 1 : -1, _id: -1 };
};

// "apple" next to "Apple", and "Paper 2" before "Paper 10".
export const TEXT_ORDER = { locale: "en", strength: 2, numericOrdering: true };

// How many rows each status tab holds, with the other filters applied.
export const statusCounts = async (model: Model<any>, filter: Record<string, unknown>) => {
  const { status: _status, ...rest } = filter;
  const rows = await model.aggregate<{ _id: string; n: number }>([{ $match: rest }, { $group: { _id: "$status", n: { $sum: 1 } } }]);
  return Object.fromEntries(rows.map((r) => [r._id, r.n])) as Record<string, number>;
};
