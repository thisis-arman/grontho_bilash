import { sortOf, TEXT_ORDER } from "../../utils/listSort";
import httpStatus from "http-status";
import { FilterQuery, Types } from "mongoose";
import AppError from "../../errors/AppError";
import { escapeRegex, pageMeta, pageParams } from "../../utils/content";
import { cleanArea, IArea } from "../../utils/area";
import { User } from "../user/user.model";
import {
  POST_DAYS,
  TTuitionPost,
  TTuitionReport,
  TTutorProfile,
  TUITION_SUBJECTS,
  TUTOR_PREFERENCES,
  TuitionApplicationModel,
  TuitionPostModel,
  TuitionReportModel,
  TutorProfileModel,
} from "./tuition.model";

type Query = Record<string, unknown>;
type PostInput = Omit<TTuitionPost, "poster" | "status" | "rejectReason" | "publishedAt" | "chosen" | "invited">;
type ProfileInput = Omit<TTutorProfile, "user" | "status" | "rejectReason">;
type Doc<T> = T & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date };

const PAGE = 20;
const MAX_OPEN_POSTS = 5;
const MAX_APPLICATIONS_A_DAY = 15;
const MAX_INVITES = 20;

const fail = (message: string, status: number = httpStatus.BAD_REQUEST) => new AppError(status, message);
const notFound = () => fail("পোস্টটা খুঁজে পাওয়া যায়নি।", httpStatus.NOT_FOUND);
const pageOf = (query: Query) => Math.min(500, Math.max(1, Math.floor(Number(query.page)) || 1));
const oneOf = <T extends string>(list: readonly T[], value: unknown) => list.find((item) => item === value);
const metaOf = (total: number, page: number) => ({ total, page, limit: PAGE, totalPages: Math.ceil(total / PAGE) });

// Posts tutors can still apply to.
const openPosts = (): FilterQuery<TTuitionPost> => ({
  status: "published",
  chosen: null,
  publishedAt: { $gte: new Date(Date.now() - POST_DAYS * 86_400_000) },
});
const isOpen = (post: TTuitionPost) =>
  post.status === "published" && !post.chosen && !!post.publishedAt && post.publishedAt.getTime() >= Date.now() - POST_DAYS * 86_400_000;

// What anyone may see. Built by hand so a new private field stays private.
const publicPost = (p: Doc<TTuitionPost>) => ({
  _id: p._id,
  classLevel: p.classLevel,
  subjects: p.subjects,
  mode: p.mode,
  area: p.area ?? null,
  daysPerWeek: p.daysPerWeek,
  time: p.time,
  pay: p.pay,
  tutorPreference: p.tutorPreference,
  note: p.note ?? "",
  publishedAt: p.publishedAt ?? null,
  open: isOpen(p),
});
const publicTutor = (p: Doc<TTutorProfile>, name: string) => ({
  _id: p._id,
  name,
  gender: p.gender,
  institution: p.institution,
  department: p.department,
  level: p.level,
  experienceYears: p.experienceYears,
  classes: p.classes,
  subjects: p.subjects,
  modes: p.modes,
  area: p.area,
  about: p.about ?? "",
});

const areaMatch = (home: IArea, within: unknown) =>
  within === "upazila" && home.upazila
    ? { "area.district": home.district, "area.upazila": home.upazila }
    : within === "district"
      ? { "area.district": home.district }
      : null;

// 0 same upazila, 1 same district, 2 same division, 3 online, 4 the rest.
const nearStage = (home: IArea, online: unknown) => ({
  $addFields: {
    near: {
      $switch: {
        branches: [
          { case: { $and: [{ $eq: ["$area.district", home.district] }, { $eq: ["$area.upazila", home.upazila ?? null] }] }, then: 0 },
          { case: { $eq: ["$area.district", home.district] }, then: 1 },
          { case: { $eq: ["$area.division", home.division] }, then: 2 },
          { case: online, then: 3 },
        ],
        default: 4,
      },
    },
  },
});

const activeNames = async (ids: Types.ObjectId[]) => {
  const users = await User.find({ _id: { $in: ids }, isDeleted: { $ne: true }, status: { $ne: "blocked" } }, { name: 1 }).lean();
  return new Map(users.map((u) => [String(u._id), String(u.name)]));
};
const isActive = async (id: Types.ObjectId) => (await activeNames([id])).size === 1;

// ── Public ───────────────────────────────────────────────────────────────

const CLASS_GROUPS: Record<string, string[]> = {
  primary: ["primary"],
  "6-10": ["6", "7", "8", "9", "10"],
  hsc: ["hsc"],
  higher: ["admission", "university"],
  other: ["other"],
};

const listPosts = async (query: Query) => {
  const page = pageOf(query);
  const filter: FilterQuery<TTuitionPost> = openPosts();
  const group = CLASS_GROUPS[String(query.group)];
  if (group) filter.classLevel = { $in: group };
  const subject = oneOf(TUITION_SUBJECTS, query.subject);
  if (subject) filter.subjects = subject;
  if (query.online === "1") filter.mode = "online";
  // A female tutor sees posts for her and posts for anyone.
  const tutor = oneOf(TUTOR_PREFERENCES, query.tutor);
  if (tutor && tutor !== "any") filter.tutorPreference = { $in: ["any", tutor] };

  const home = cleanArea(query);
  const place = home && query.online !== "1" ? areaMatch(home, query.within) : null;
  if (place) Object.assign(filter, place);

  const [rows, total] = await Promise.all([
    TuitionPostModel.aggregate<Doc<TTuitionPost>>([
      { $match: filter },
      ...(home ? [nearStage(home, { $eq: ["$mode", "online"] })] : []),
      { $sort: { ...(home ? { near: 1 as const } : {}), publishedAt: -1, _id: -1 } },
      { $skip: (page - 1) * PAGE },
      { $limit: PAGE },
      { $project: { contactNo: 0 } },
    ]),
    TuitionPostModel.countDocuments(filter),
  ]);
  return { data: rows.map(publicPost), meta: metaOf(total, page) };
};

const listTutors = async (query: Query) => {
  const page = pageOf(query);
  const filter: FilterQuery<TTutorProfile> = { listed: true, status: "published" };
  const group = CLASS_GROUPS[String(query.group)];
  if (group) filter.classes = { $in: group };
  const subject = oneOf(TUITION_SUBJECTS, query.subject);
  if (subject) filter.subjects = subject;
  if (query.online === "1") filter.modes = "online";
  const gender = oneOf(TUTOR_PREFERENCES, query.tutor);
  if (gender && gender !== "any") filter.gender = gender;

  const home = cleanArea(query);
  const place = home && query.online !== "1" ? areaMatch(home, query.within) : null;
  if (place) Object.assign(filter, place);

  const [rows, total] = await Promise.all([
    TutorProfileModel.aggregate<Doc<TTutorProfile>>([
      { $match: filter },
      ...(home ? [nearStage(home, { $in: ["online", "$modes"] })] : []),
      { $sort: { ...(home ? { near: 1 as const } : {}), updatedAt: -1, _id: -1 } },
      { $skip: (page - 1) * PAGE },
      { $limit: PAGE },
      { $project: { contactNo: 0 } },
    ]),
    TutorProfileModel.countDocuments(filter),
  ]);
  const names = await activeNames(rows.map((r) => r.user));
  return {
    data: rows.flatMap((r) => (names.has(String(r.user)) ? [publicTutor(r, names.get(String(r.user)) as string)] : [])),
    meta: metaOf(total, page),
  };
};

const getPost = async (id: string) => {
  const post = await TuitionPostModel.findOne({ _id: id, status: { $in: ["published", "closed"] } }).lean<Doc<TTuitionPost>>();
  if (!post) throw notFound();
  return publicPost(post);
};

// ── Poster ───────────────────────────────────────────────────────────────

const withArea = (mode: TTuitionPost["mode"], input: unknown) => {
  const area = cleanArea(input);
  if (!area && mode !== "online") throw fail("জেলা বেছে নাও।");
  return mode === "online" ? null : area;
};

const createPost = async (userId: string, input: PostInput) => {
  const open = await TuitionPostModel.countDocuments({
    poster: userId,
    $or: [{ status: "pending" }, openPosts()],
  });
  if (open >= MAX_OPEN_POSTS) throw fail(`একসাথে ${MAX_OPEN_POSTS}টির বেশি পোস্ট চালু রাখা যায় না। আগে একটা বন্ধ করো।`);
  const post = await TuitionPostModel.create({ ...input, area: withArea(input.mode, input.area), poster: userId });
  return { _id: post._id };
};

const ownPost = async (userId: string, id: string) => {
  const post = await TuitionPostModel.findOne({ _id: id, poster: userId });
  if (!post) throw notFound();
  return post;
};

const getOwnPost = async (userId: string, id: string) => {
  const post = await TuitionPostModel.findOne({ _id: id, poster: userId }).select("+contactNo").lean<Doc<TTuitionPost>>();
  if (!post) throw notFound();
  return { ...publicPost(post), status: post.status, contactNo: post.contactNo };
};

// Every edit is checked again, so an approved post can't be swapped for
// something else. Saving a closed or expired post puts it up again.
const updatePost = async (userId: string, id: string, input: PostInput) => {
  const post = await ownPost(userId, id);
  if (post.chosen) throw fail("টিউটর বেছে নেওয়ার পর পোস্ট বদলানো যায় না।");
  post.set({ ...input, area: withArea(input.mode, input.area), status: "pending", rejectReason: undefined });
  await post.save();
  return { _id: post._id };
};

const closePost = async (userId: string, id: string) => {
  const post = await ownPost(userId, id);
  if (post.status !== "rejected") {
    post.status = "closed";
    await post.save();
  }
  return { _id: post._id };
};

const myPosts = async (userId: string) => {
  const posts = await TuitionPostModel.find({ poster: userId }).sort({ createdAt: -1 }).limit(50).lean<Doc<TTuitionPost>[]>();
  const counts = await TuitionApplicationModel.aggregate<{ _id: Types.ObjectId; n: number }>([
    { $match: { post: { $in: posts.map((p) => p._id) } } },
    { $group: { _id: "$post", n: { $sum: 1 } } },
  ]);
  const byPost = new Map(counts.map((c) => [String(c._id), c.n]));
  return posts.map((p) => ({
    ...publicPost(p),
    status: p.status,
    rejectReason: p.rejectReason ?? "",
    applicants: byPost.get(String(p._id)) ?? 0,
    chosen: !!p.chosen,
  }));
};

const applicants = async (userId: string, id: string) => {
  const post = await ownPost(userId, id);
  const rows = await TuitionApplicationModel.find({ post: post._id }).sort({ createdAt: 1 }).limit(200).lean();
  const tutors = rows.map((r) => r.tutor);
  const [profiles, names] = await Promise.all([
    TutorProfileModel.find({ user: { $in: tutors } }).lean<Doc<TTutorProfile>[]>(),
    activeNames(tutors),
  ]);
  const byUser = new Map(profiles.map((p) => [String(p.user), p]));
  // Only the chosen tutor's number, and not when the post was taken down.
  const chosenRow = rows.find((r) => String(r._id) === String(post.chosen));
  const number =
    chosenRow && post.status !== "rejected" && names.has(String(chosenRow.tutor))
      ? (await TutorProfileModel.findOne({ user: chosenRow.tutor }).select("+contactNo").lean())?.contactNo
      : undefined;

  return {
    post: { ...publicPost(post.toObject() as Doc<TTuitionPost>), status: post.status },
    applicants: rows.flatMap((r) => {
      const profile = byUser.get(String(r.tutor));
      const name = names.get(String(r.tutor));
      if (!profile || !name) return [];
      const chosen = r === chosenRow;
      return [{ _id: r._id, message: r.message, createdAt: r.createdAt, tutor: publicTutor(profile, name), chosen, contactNo: chosen ? number ?? null : null }];
    }),
  };
};

// Choosing shows both numbers. Undoing (applicationId: null) hides them again
// on the site and puts the post back in the list.
const choose = async (userId: string, id: string, applicationId: string | null) => {
  if (!applicationId) {
    const undone = await TuitionPostModel.findOneAndUpdate({ _id: id, poster: userId, status: "published" }, { chosen: null });
    if (!undone) throw notFound();
    return { chosen: null };
  }
  const application = await TuitionApplicationModel.findOne({ _id: applicationId, post: id }).lean();
  if (!application || !(await isActive(application.tutor))) throw fail("এই আবেদনটা আর নেই।", httpStatus.NOT_FOUND);
  // One update, so two quick taps can't share numbers with two tutors.
  const post = await TuitionPostModel.findOneAndUpdate(
    { _id: id, poster: userId, status: "published", $or: [{ chosen: null }, { chosen: application._id }] },
    { chosen: application._id }
  );
  if (!post) throw fail("আগে বেছে নেওয়া টিউটর বাদ দাও, তারপর আরেকজনকে বেছে নাও।", httpStatus.CONFLICT);
  return { chosen: application._id };
};

const invite = async (userId: string, postId: string, profileId: string) => {
  const post = await ownPost(userId, postId);
  if (!isOpen(post)) throw fail("এই পোস্ট এখন চালু নেই।");
  const profile = await TutorProfileModel.findOne({ _id: profileId, listed: true, status: "published" });
  if (!profile || !(await isActive(profile.user))) throw fail("এই টিউটর আর তালিকায় নেই।", httpStatus.NOT_FOUND);
  if (String(profile.user) === userId) throw fail("এটা তোমার নিজের প্রোফাইল।");
  if (post.tutorPreference !== "any" && post.tutorPreference !== profile.gender) throw fail("এই পোস্টে অন্য ধরনের টিউটর চাওয়া হয়েছে।");
  if (post.invited.length >= MAX_INVITES) throw fail("এই পোস্টে আর কাউকে ডাকা যাবে না।");
  await TuitionPostModel.updateOne({ _id: post._id }, { $addToSet: { invited: profile.user } });
  return { invited: true };
};

// ── Tutor ────────────────────────────────────────────────────────────────

const myProfile = async (userId: string) => TutorProfileModel.findOne({ user: userId }).select("+contactNo -user").lean();

const saveProfile = async (userId: string, input: ProfileInput) => {
  const area = cleanArea(input.area);
  if (!area) throw fail("জেলা বেছে নাও।");
  await TutorProfileModel.findOneAndUpdate(
    { user: userId },
    { $set: { ...input, area, status: "pending" }, $unset: { rejectReason: 1 } },
    { upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  return myProfile(userId);
};

const apply = async (userId: string, id: string, message: string) => {
  const post = await TuitionPostModel.findById(id).lean<Doc<TTuitionPost>>();
  if (!post || !["published", "closed"].includes(post.status)) throw notFound();
  if (!isOpen(post) || !(await isActive(post.poster))) throw fail("এই টিউশনিতে আর আবেদন নেওয়া হচ্ছে না।");
  if (String(post.poster) === userId) throw fail("এটা তোমার নিজের পোস্ট।");
  const profile = await TutorProfileModel.findOne({ user: userId }).lean();
  if (!profile) throw fail("আগে তোমার টিউটর প্রোফাইল বানাও।");
  if (post.tutorPreference !== "any" && post.tutorPreference !== profile.gender) {
    throw fail(post.tutorPreference === "female" ? "এই পোস্টে নারী টিউটর চাওয়া হয়েছে।" : "এই পোস্টে পুরুষ টিউটর চাওয়া হয়েছে।");
  }
  if (await TuitionApplicationModel.exists({ post: id, tutor: userId })) throw fail("তুমি আগেই আবেদন করেছ।", httpStatus.CONFLICT);
  const today = await TuitionApplicationModel.countDocuments({ tutor: userId, createdAt: { $gte: new Date(Date.now() - 86_400_000) } });
  if (today >= MAX_APPLICATIONS_A_DAY) throw fail("আজ অনেকগুলো আবেদন করেছ। কাল আবার চেষ্টা করো।", httpStatus.TOO_MANY_REQUESTS);
  await TuitionApplicationModel.create({ post: id, tutor: userId, message });
  return { applied: true };
};

const withdraw = async (userId: string, id: string) => {
  const application = await TuitionApplicationModel.findOneAndDelete({ post: id, tutor: userId });
  // If this tutor had been chosen, the post opens again.
  if (application) await TuitionPostModel.updateOne({ _id: id, chosen: application._id }, { chosen: null });
  return { withdrawn: !!application };
};

const myApplications = async (userId: string) => {
  const rows = await TuitionApplicationModel.find({ tutor: userId }).sort({ createdAt: -1 }).limit(100).lean();
  const [posts, invites] = await Promise.all([
    TuitionPostModel.find({ _id: { $in: rows.map((r) => r.post) } }).select("+contactNo").lean<Doc<TTuitionPost>[]>(),
    TuitionPostModel.find({ ...openPosts(), invited: userId, _id: { $nin: rows.map((r) => r.post) } }).sort({ publishedAt: -1 }).limit(50).lean<Doc<TTuitionPost>[]>(),
  ]);
  const posters = await activeNames(posts.map((p) => p.poster));
  const byId = new Map(posts.map((p) => [String(p._id), p]));
  return {
    applications: rows.flatMap((r) => {
      const post = byId.get(String(r.post));
      if (!post) return [];
      const chosen = String(post.chosen) === String(r._id) && post.status !== "rejected";
      const name = posters.get(String(post.poster));
      return [{
        _id: r._id,
        message: r.message,
        createdAt: r.createdAt,
        post: publicPost(post),
        state: chosen ? "chosen" : isOpen(post) ? "waiting" : "closed",
        poster: chosen && name ? { name, contactNo: post.contactNo } : null,
      }];
    }),
    invites: invites.map(publicPost),
  };
};

// What the signed-in visitor has to do with one post.
const viewerState = async (userId: string, id: string) => {
  const [mine, applied, profile] = await Promise.all([
    TuitionPostModel.exists({ _id: id, poster: userId }),
    TuitionApplicationModel.exists({ post: id, tutor: userId }),
    TutorProfileModel.findOne({ user: userId }).lean<Doc<TTutorProfile>>(),
  ]);
  const name = profile ? (await activeNames([profile.user])).get(userId) ?? "" : "";
  return { mine: !!mine, applied: !!applied, profile: profile ? publicTutor(profile, name) : null };
};

const report = async (userId: string, id: string, input: Pick<TTuitionReport, "reason" | "detail">) => {
  if (!(await TuitionPostModel.exists({ _id: id, status: { $ne: "pending" } }))) throw notFound();
  await TuitionReportModel.updateOne({ post: id, reporter: userId }, { $set: input }, { upsert: true, runValidators: true });
  return { reported: true };
};

// ── Admin ────────────────────────────────────────────────────────────────

const PERSON = "name email contactNo status";

const POST_SORT = { pay: "pay", daysPerWeek: "daysPerWeek", createdAt: "createdAt" };
const TUTOR_SORT = { department: "department", experienceYears: "experienceYears", updatedAt: "updatedAt" };

const matching = (query: Query, fields: string[]) => {
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  return q ? { $or: fields.map((f) => ({ [f]: { $regex: escapeRegex(q), $options: "i" } })) } : {};
};

const adminPosts = async (query: Query) => {
  const { page, limit, skip } = pageParams(query, PAGE, 100);
  const reported = await TuitionReportModel.distinct("post");
  const status = oneOf(["pending", "published", "rejected", "closed"] as const, query.status) ?? "pending";
  const classLevel = typeof query.classLevel === "string" && query.classLevel;
  const filter: FilterQuery<TTuitionPost> = {
    ...(query.status === "reported" ? { _id: { $in: reported }, status: { $ne: "rejected" } } : { status }),
    ...(classLevel && { classLevel }),
    ...matching(query, ["contactNo", "note", "area.district", "area.upazila"]),
  };
  const [rows, total, grouped, reportedCount, tutorsWaiting] = await Promise.all([
    TuitionPostModel.find(filter)
      .select("+contactNo")
      .populate("poster", PERSON)
      .sort(sortOf(query, POST_SORT, { createdAt: status === "pending" ? 1 : -1, _id: -1 }))
      .skip(skip)
      .limit(limit)
      .lean(),
    TuitionPostModel.countDocuments(filter),
    TuitionPostModel.aggregate<{ _id: string; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
    TuitionPostModel.countDocuments({ _id: { $in: reported }, status: { $ne: "rejected" } }),
    TutorProfileModel.countDocuments({ listed: true, status: "pending" }),
  ]);
  const reports = await TuitionReportModel.find({ post: { $in: rows.map((r) => r._id) } }, { post: 1, reason: 1, detail: 1, createdAt: 1 }).lean();
  return {
    data: rows.map((r) => ({ ...r, reports: reports.filter((x) => String(x.post) === String(r._id)) })),
    counts: { pending: 0, published: 0, rejected: 0, closed: 0, ...Object.fromEntries(grouped.map((g) => [g._id, g.n])), reported: reportedCount, tutors: tutorsWaiting },
    meta: pageMeta(total, page, limit),
  };
};

const reviewPost = async (id: string, status: "published" | "rejected", rejectReason?: string) => {
  const post = await TuitionPostModel.findById(id);
  if (!post) throw notFound();
  if (status === "published" && post.status === "closed") throw fail("The owner closed this post.");
  if (status === "published" && post.status !== "published") post.publishedAt = new Date();
  post.status = status;
  post.rejectReason = status === "rejected" ? rejectReason : undefined;
  await post.save();
  // Approving after a look settles the reports so far.
  if (status === "published") await TuitionReportModel.deleteMany({ post: post._id });
  return { _id: post._id, status };
};

const adminTutors = async (query: Query) => {
  const { page, limit, skip } = pageParams(query, PAGE, 100);
  const status = oneOf(["pending", "published", "rejected"] as const, query.status) ?? "pending";
  const filter: FilterQuery<TTutorProfile> = { listed: true, status, ...matching(query, ["contactNo", "department", "institution", "area.district", "area.upazila"]) };
  const [data, total] = await Promise.all([
    TutorProfileModel.find(filter).select("+contactNo").populate("user", PERSON).sort(sortOf(query, TUTOR_SORT, { updatedAt: 1, _id: -1 })).collation(TEXT_ORDER).skip(skip).limit(limit).lean(),
    TutorProfileModel.countDocuments(filter),
  ]);
  return { data, meta: pageMeta(total, page, limit) };
};

const reviewTutor = async (id: string, status: "published" | "rejected", rejectReason?: string) => {
  const profile = await TutorProfileModel.findByIdAndUpdate(id, status === "rejected" ? { status, rejectReason } : { status, $unset: { rejectReason: 1 } });
  if (!profile) throw fail("Profile not found", httpStatus.NOT_FOUND);
  return { _id: profile._id, status };
};

export const tuitionService = {
  listPosts, listTutors, getPost, createPost, getOwnPost, updatePost, closePost, myPosts, applicants, choose, invite,
  myProfile, saveProfile, apply, withdraw, myApplications, viewerState, report, adminPosts, reviewPost, adminTutors, reviewTutor,
};
