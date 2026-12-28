import { sortOf, statusCounts, TEXT_ORDER } from "../../utils/listSort";
import httpStatus from "http-status";
import { Types } from "mongoose";
import AppError from "../../errors/AppError";
import { escapeRegex, pageMeta, pageParams, readingMinutes, uniqueSlug } from "../../utils/content";
import { BLOG_CATEGORIES, BlogModel, TBlog } from "./blog.model";
import { GB_GUIDES } from "./data/guides";

type BlogInput = Partial<Omit<TBlog, "author" | "views" | "isDeleted" | "readingTime" | "publishedAt">>;

const AUTHOR_FIELDS = "name";
const LIST_FIELDS = "-content";

const assertPublishable = (blog: Partial<TBlog>) => {
  const missing: string[] = [];
  if (!blog.coverImage) missing.push("a cover image");
  if (!blog.excerpt) missing.push("a short summary");
  if (!blog.content || blog.content.trim().length < 50) missing.push("at least a few sentences of content");
  if (missing.length) {
    throw new AppError(httpStatus.BAD_REQUEST, `To publish, add ${missing.join(", ")}.`);
  }
};

const getOwnedOrThrow = async (id: string) => {
  if (!Types.ObjectId.isValid(id)) throw new AppError(httpStatus.BAD_REQUEST, "Invalid post ID");
  const blog = await BlogModel.findOne({ _id: id, isDeleted: false });
  if (!blog) throw new AppError(httpStatus.NOT_FOUND, "Post not found");
  return blog;
};

const createBlog = async (payload: BlogInput, authorId: string) => {
  const status = payload.status ?? "draft";
  if (status === "published") assertPublishable(payload);

  return BlogModel.create({
    ...payload,
    status,
    slug: await uniqueSlug(BlogModel, payload.slug || payload.title || "post"),
    readingTime: readingMinutes(payload.content),
    publishedAt: status === "published" ? new Date() : undefined,
    author: authorId,
  });
};

const updateBlog = async (id: string, payload: BlogInput) => {
  const blog = await getOwnedOrThrow(id);
  const next = { ...blog.toObject(), ...payload };

  if (next.status === "published") assertPublishable(next);

  if (payload.slug && payload.slug !== blog.slug) {
    payload.slug = await uniqueSlug(BlogModel, payload.slug, id);
  }

  Object.assign(blog, payload);
  if (payload.content !== undefined) blog.readingTime = readingMinutes(payload.content);
  // First publish sets the date; later edits keep it so the post does not
  // jump back to the top of the list.
  if (blog.status === "published" && !blog.publishedAt) blog.publishedAt = new Date();

  await blog.save();
  return blog;
};

const deleteBlog = async (id: string) => {
  const blog = await getOwnedOrThrow(id);
  blog.isDeleted = true;
  await blog.save();
  return null;
};

// ── Public ───────────────────────────────────────────────────────────────

const listPublished = async (query: Record<string, unknown>) => {
  const { page, limit, skip } = pageParams(query, 9, 30);
  const filter: Record<string, unknown> = { status: "published", isDeleted: false };

  if (query.category) filter.category = String(query.category);
  if (query.tag) filter.tags = String(query.tag).toLowerCase();
  const search = String(query.search ?? "").trim().slice(0, 100);
  if (search) {
    const pattern = escapeRegex(search);
    filter.$or = [
      { title: { $regex: pattern, $options: "i" } },
      { excerpt: { $regex: pattern, $options: "i" } },
      { tags: { $regex: pattern, $options: "i" } },
      { "bookReview.bookTitle": { $regex: pattern, $options: "i" } },
    ];
  }

  const [data, total] = await Promise.all([
    BlogModel.find(filter)
      .select(LIST_FIELDS)
      .populate("author", AUTHOR_FIELDS)
      .sort({ publishedAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),
    BlogModel.countDocuments(filter),
  ]);

  return { data, meta: pageMeta(total, page, limit) };
};

const getPublishedBySlug = async (slug: string) => {
  const blog = await BlogModel.findOneAndUpdate(
    { slug, status: "published", isDeleted: false },
    { $inc: { views: 1 } },
    // A visit is not an edit: leave updatedAt alone.
    { new: true, timestamps: false }
  ).populate("author", AUTHOR_FIELDS);

  if (!blog) throw new AppError(httpStatus.NOT_FOUND, "Post not found");

  const related = await BlogModel.find({
    _id: { $ne: blog._id },
    category: blog.category,
    status: "published",
    isDeleted: false,
  })
    .select(LIST_FIELDS)
    .sort({ publishedAt: -1 })
    .limit(3);

  return { post: blog, related };
};

// ── Admin ────────────────────────────────────────────────────────────────

const ADMIN_SORT = { title: "title", status: "status", views: "views", updatedAt: "updatedAt" };

const listForAdmin = async (query: Record<string, unknown>) => {
  const { page, limit, skip } = pageParams(query, 20, 100);
  const filter: Record<string, unknown> = { isDeleted: false };
  if (query.status === "draft" || query.status === "published") filter.status = query.status;
  if (typeof query.category === "string" && query.category) filter.category = query.category;
  const search = String(query.search ?? "").trim().slice(0, 100);
  if (search) filter.title = { $regex: escapeRegex(search), $options: "i" };

  const [data, total, counts] = await Promise.all([
    BlogModel.find(filter)
      .select(LIST_FIELDS)
      .populate("author", AUTHOR_FIELDS)
      .sort(sortOf(query, ADMIN_SORT, { updatedAt: -1, _id: -1 }))
      .collation(TEXT_ORDER)
      .skip(skip)
      .limit(limit),
    BlogModel.countDocuments(filter),
    statusCounts(BlogModel, filter),
  ]);
  return { data, counts, meta: pageMeta(total, page, limit) };
};

const getForAdmin = (id: string) => getOwnedOrThrow(id);

// Publishes the team's guides (data/guides.ts) under the admin's name.
// Guides whose slug already exists are left alone, so this is safe to run
// again after new guides are added.
const importGuides = async (authorId: string) => {
  const existing = new Set(
    (await BlogModel.find({ slug: { $in: GB_GUIDES.map((g) => g.slug) } }, { slug: 1 }).lean()).map((b) => b.slug)
  );
  const fresh = GB_GUIDES.filter((g) => !existing.has(g.slug));
  const now = Date.now();
  await BlogModel.insertMany(
    fresh.map((g, i) => ({
      ...g,
      status: "published",
      // A minute apart, so the newest-first list keeps the written order.
      publishedAt: new Date(now - i * 60_000),
      readingTime: readingMinutes(g.content),
      author: authorId,
    }))
  );
  return { created: fresh.length, skipped: existing.size, total: GB_GUIDES.length };
};

// For the server-rendered page: no view count (the app counts the visit).
const getPublishedPage = (slug: string) =>
  BlogModel.findOne({ slug, status: "published", isDeleted: false }).populate<{ author: { name?: string } | null }>("author", AUTHOR_FIELDS).lean();

// Categories that have at least one published post, for the reader's filter.
const usedCategories = async () => {
  const used = new Set<string>(await BlogModel.distinct("category", { status: "published", isDeleted: false }));
  return BLOG_CATEGORIES.filter((name) => used.has(name));
};

export const blogService = {
  usedCategories,
  importGuides,
  getPublishedPage,
  createBlog,
  updateBlog,
  deleteBlog,
  listPublished,
  getPublishedBySlug,
  listForAdmin,
  getForAdmin,
};
