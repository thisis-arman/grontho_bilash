import httpStatus from "http-status";
import { FilterQuery, Types } from "mongoose";
import AppError from "../../errors/AppError";
import { cleanArea, IArea } from "../../utils/area";
import { escapeRegex, pageMeta, pageParams } from "../../utils/content";
import { sortOf, statusCounts, TEXT_ORDER } from "../../utils/listSort";
import { buildTextFilter, queryKey, textMatches } from "../../utils/searchText";
import { ProductModel } from "../book/product.model";
import { FOR_SALE, PRODUCT_SEARCH_FIELDS } from "../search/search.service";
import { BookRequestModel, REQUEST_DAYS, REQUEST_KINDS, REQUEST_STATUSES, TBookRequest } from "./bookRequest.model";

type Query = Record<string, unknown>;
export type RequestInput = { title: string; author?: string; kind: TBookRequest["kind"]; maxPrice: number; area: unknown };
type Doc = TBookRequest & { _id: Types.ObjectId; createdAt: Date };

const PAGE = 20;
const MAX_OPEN = 10;
const MAX_OFFERS = 30;

const fail = (message: string, status: number = httpStatus.BAD_REQUEST) => new AppError(status, message);
const notFound = () => fail("পোস্টটা খুঁজে পাওয়া যায়নি।", httpStatus.NOT_FOUND);
const oneOf = <T extends string>(list: readonly T[], value: unknown) => list.find((item) => item === value);
const since = () => new Date(Date.now() - REQUEST_DAYS * 86_400_000);

const onBoard = (): FilterQuery<TBookRequest> => ({ status: "published", publishedAt: { $gte: since() } });
const isOpen = (r: Pick<TBookRequest, "status" | "publishedAt">) => r.status === "published" && !!r.publishedAt && r.publishedAt >= since();

// What anyone may see: never who asked, or who joined.
const publicRequest = (r: Doc) => ({
  _id: r._id,
  title: r.title,
  author: r.author ?? "",
  kind: r.kind,
  maxPrice: r.maxPrice,
  area: r.area,
  people: r.joined.length + 1,
  publishedAt: r.publishedAt ?? null,
  open: isOpen(r),
});

const areaFrom = (input: unknown): IArea => {
  const area = cleanArea(input);
  if (!area) throw fail("কোন জেলা, বলো।");
  return area;
};

// ── Everyone ─────────────────────────────────────────────────────────────

const list = async (query: Query) => {
  const { page, limit, skip } = pageParams(query, PAGE);
  const filter: FilterQuery<TBookRequest> = { ...onBoard(), ...buildTextFilter(query.search, ["title", "author"]) };
  const kind = oneOf(REQUEST_KINDS, query.kind);
  if (kind) filter.kind = kind;
  const home = cleanArea(query);
  if (home && query.within === "district") filter["area.district"] = home.district;

  const near = home && {
    $addFields: {
      near: {
        $switch: {
          branches: [
            { case: { $eq: ["$area.district", home.district] }, then: 0 },
            { case: { $eq: ["$area.division", home.division] }, then: 1 },
          ],
          default: 2,
        },
      },
    },
  };
  const [rows, total] = await Promise.all([
    BookRequestModel.aggregate<Doc>([
      { $match: filter },
      ...(near ? [near] : []),
      { $sort: { ...(near ? { near: 1 as const } : {}), publishedAt: -1, _id: -1 } },
      { $skip: skip },
      { $limit: limit },
    ]),
    BookRequestModel.countDocuments(filter),
  ]);
  return { data: rows.map(publicRequest), meta: pageMeta(total, page, limit) };
};

const getOne = async (id: string) => {
  const request = await BookRequestModel.findOne({ _id: id, status: { $in: ["published", "closed"] }, publishedAt: { $ne: null } }).lean<Doc>();
  if (!request) throw notFound();
  return publicRequest(request);
};

// ── The student ──────────────────────────────────────────────────────────

const create = async (user: string, input: RequestInput & { anyway?: boolean }) => {
  const { anyway, ...fields } = input;
  const area = areaFrom(fields.area);
  const mine = await BookRequestModel.find({ user, $or: [{ status: "pending" }, onBoard()] }, { title: 1 }).lean();
  if (mine.some((r) => queryKey(r.title) === queryKey(fields.title))) throw fail("এই বইটা তুমি আগেই চেয়েছ।", httpStatus.CONFLICT);
  if (mine.length >= MAX_OPEN) throw fail("একসাথে ১০টার বেশি বই চাওয়া যায় না। আগে একটা বন্ধ করো।");

  // The book may be in the shop already: say so before posting.
  if (!anyway) {
    const available = await ProductModel.countDocuments({ ...FOR_SALE, ...buildTextFilter(fields.title, PRODUCT_SEARCH_FIELDS) });
    if (available) return { _id: null, available };
  }
  const request = await BookRequestModel.create({ ...fields, area, user });
  return { _id: request._id, available: 0 };
};

const own = async (user: string, id: string) => {
  const request = await BookRequestModel.findOne({ _id: id, user });
  if (!request) throw notFound();
  return request;
};

// Only before it goes up: people who joined asked for the book as it was.
const update = async (user: string, id: string, input: RequestInput) => {
  const request = await own(user, id);
  if (request.status !== "pending" && request.status !== "rejected") throw fail("চালু পোস্ট বদলানো যায় না। এটা বন্ধ করে নতুন করে চাও।");
  // Anyone who joined before it was taken down asked for the old name.
  if (queryKey(request.title) !== queryKey(input.title)) request.set({ joined: [], offers: [] });
  request.set({ ...input, author: input.author || undefined, area: areaFrom(input.area), status: "pending", rejectReason: undefined });
  await request.save();
  return { _id: request._id };
};

// The others may still need the book, so the post passes to the next person.
const close = async (user: string, id: string) => {
  const request = await own(user, id);
  if (isOpen(request) && request.joined.length) {
    const [next] = request.joined;
    await BookRequestModel.updateOne({ _id: id, user }, { $set: { user: next }, $pull: { joined: next } });
    return { _id: request._id };
  }
  request.status = "closed";
  await request.save();
  return { _id: request._id };
};

const mine = async (user: string) => {
  const [asked, joined] = await Promise.all([
    BookRequestModel.find({ user }).sort({ createdAt: -1 }).limit(50).lean<Doc[]>(),
    BookRequestModel.find({ joined: user, status: { $in: ["published", "closed"] } }).sort({ publishedAt: -1 }).limit(50).lean<Doc[]>(),
  ]);
  const products = await ProductModel.find(
    { ...FOR_SALE, _id: { $in: [...asked, ...joined].flatMap((r) => r.offers) } },
    { title: 1, slug: 1, price: 1, condition: 1, area: 1 }
  ).lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const withOffers = (r: Doc) => ({
    ...publicRequest(r),
    offers: r.offers.flatMap((id) => {
      const p = byId.get(String(id));
      return p ? [{ _id: p._id, title: p.title, slug: p.slug, price: p.price?.basePrice ?? 0, condition: p.condition, area: p.area ?? null }] : [];
    }),
  });
  return {
    asked: asked.map((r) => ({ ...withOffers(r), status: r.status, rejectReason: r.rejectReason ?? "" })),
    joined: joined.map(withOffers),
  };
};

const join = async (user: string, id: string) => {
  const request = await BookRequestModel.findOneAndUpdate({ _id: id, user: { $ne: user }, ...onBoard() }, { $addToSet: { joined: user } }, { new: true }).lean<Doc>();
  if (!request) throw fail("এই পোস্টটা আর চালু নেই।");
  return { people: request.joined.length + 1 };
};
const leave = async (user: string, id: string) => {
  await BookRequestModel.updateOne({ _id: id }, { $pull: { joined: user } });
  return { _id: id };
};

// ── A new listing in the shop ────────────────────────────────────────────

type Listing = { _id: unknown; seller?: unknown };

// Adds the listing to every post it answers and says who to tell. The seller
// may have come from one post's "আমার কাছে আছে" button: that one always counts.
const matchListing = async (listing: Listing, text: string, requestId?: string) => {
  const waiting = await BookRequestModel.find({ $or: [{ status: "pending" }, onBoard()], user: { $ne: listing.seller } }, { title: 1, user: 1, joined: 1 })
    .sort({ createdAt: 1 })
    .limit(5000)
    .lean<Doc[]>();
  const matched = waiting.filter((r) => String(r._id) === requestId || textMatches(r.title, text));
  if (!matched.length) return [];
  await BookRequestModel.updateMany(
    { _id: { $in: matched.map((r) => r._id) }, [`offers.${MAX_OFFERS - 1}`]: { $exists: false } },
    { $addToSet: { offers: listing._id } }
  );
  return matched.flatMap((r) => [r.user, ...r.joined].map((user) => ({ user, query: r.title })));
};

// ── Admin ────────────────────────────────────────────────────────────────

const SORT = { title: "title", maxPrice: "maxPrice", people: "people", createdAt: "createdAt" };

const adminList = async (query: Query) => {
  const { page, limit, skip } = pageParams(query, PAGE, 100);
  const status = oneOf(REQUEST_STATUSES, query.status) ?? "pending";
  const kind = oneOf(REQUEST_KINDS, query.kind);
  const q = typeof query.q === "string" ? escapeRegex(query.q.trim().slice(0, 100)) : "";
  const filter: FilterQuery<TBookRequest> = {
    status,
    ...(kind && { kind }),
    ...(q && { $or: ["title", "author", "area.district", "area.upazila"].map((f) => ({ [f]: { $regex: q, $options: "i" } })) }),
  };
  const [rows, total, counts] = await Promise.all([
    BookRequestModel.aggregate([
      { $match: filter },
      { $addFields: { people: { $add: [{ $size: "$joined" }, 1] }, found: { $size: "$offers" } } },
      { $project: { joined: 0, offers: 0 } },
      { $sort: sortOf(query, SORT, { createdAt: status === "pending" ? 1 : -1, _id: -1 }) },
      { $skip: skip },
      { $limit: limit },
    ]).collation(TEXT_ORDER),
    BookRequestModel.countDocuments(filter),
    statusCounts(BookRequestModel, filter),
  ]);
  const data = await BookRequestModel.populate(rows, { path: "user", select: "name email status" });
  return { data, counts: { pending: 0, published: 0, rejected: 0, closed: 0, ...counts }, meta: pageMeta(total, page, limit) };
};

const review = async (id: string, status: "published" | "rejected", rejectReason?: string) => {
  if (status === "rejected" && !rejectReason) throw fail("Write a reason. The student will read it.");
  const request = await BookRequestModel.findById(id);
  if (!request) throw fail("Post not found", httpStatus.NOT_FOUND);
  if (request.status === "closed") throw fail("The student closed this post.");
  if (status === "published" && request.status !== "published") request.publishedAt = new Date();
  request.status = status;
  request.rejectReason = status === "rejected" ? rejectReason : undefined;
  await request.save();
  return { _id: request._id, status };
};

export const bookRequestService = { list, getOne, create, update, close, mine, join, leave, matchListing, adminList, review };
