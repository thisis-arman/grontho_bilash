import { Request, Response, Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { Auth } from "../../middlewares/auth";
import validateRequest from "../../middlewares/validateRequest";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { USER_ROLE } from "../user/user.interface";
import { REPORT_REASONS, TUITION_CLASSES, TUITION_MODES, TUITION_SUBJECTS, TUITION_TIMES, TUTOR_PREFERENCES } from "./tuition.model";
import { tuitionService as service } from "./tuition.service";

const router = Router();
const anyUser = Auth(USER_ROLE.user, USER_ROLE.admin, USER_ROLE.superAdmin);
const adminOnly = Auth(USER_ROLE.admin, USER_ROLE.superAdmin);
// Counted per account, not per address: many phones share one mobile address.
// Always placed after anyUser.
const writeLimiter = rateLimit({
  keyGenerator: (req) => req.user.id,
  windowMs: 60 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "অনেক বেশি অনুরোধ। কিছুক্ষণ পরে আবার চেষ্টা করো।" },
});

// ── Checks ───────────────────────────────────────────────────────────────

const asciiDigits = (value: string) => value.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));

// Saved as 01XXXXXXXXX, however it was typed.
const phone = z
  .string()
  .transform((v) => asciiDigits(v).replace(/[^\d]/g, "").replace(/^88(?=01)/, ""))
  .refine((v) => /^01[3-9]\d{8}$/.test(v), "সঠিক মোবাইল নম্বর দাও, যেমন 01712345678");

// Public text must not carry a phone number, email or link: that would go
// around the rule that numbers are shared only after a tutor is chosen.
const noContact = (value: string) => {
  const digits = asciiDigits(value);
  return !/(\d[\s().+-]*){9,}/.test(digits) && !/@|https?:|www\.|\.(com|me|net|org|bd)\b/i.test(value);
};
const CONTACT_MESSAGE = "এখানে ফোন নম্বর, ইমেইল বা লিংক লেখা যাবে না।";
const text = (max: number) => z.string().trim().max(max, "লেখাটা একটু ছোট করো").refine(noContact, CONTACT_MESSAGE);
const required = (max: number, message: string) => z.string().trim().min(2, message).max(max, "লেখাটা একটু ছোট করো").refine(noContact, CONTACT_MESSAGE);
const area = z.object({ district: z.string().max(40), upazila: z.string().max(60).optional() });
const some = <T extends [string, ...string[]]>(values: T, message: string) =>
  z.array(z.enum(values)).min(1, message).max(values.length).transform((list) => [...new Set(list)]);
const id = z.string().regex(/^[0-9a-f]{24}$/i, "ভুল লিংক");

const adult = z.literal(true, { errorMap: () => ({ message: "নিচের ঘরে টিক দাও।" }) });
const postSchema = z.object({
  classLevel: z.enum(TUITION_CLASSES),
  subjects: some([...TUITION_SUBJECTS], "অন্তত একটা বিষয় বেছে নাও"),
  mode: z.enum(TUITION_MODES),
  area: area.nullable().optional(),
  daysPerWeek: z.number().int().min(1).max(7),
  time: z.enum(TUITION_TIMES),
  pay: z.number().int().min(300, "মাসে অন্তত ৩০০ টাকা লেখো").max(100_000, "বেতনটা আবার দেখো"),
  tutorPreference: z.enum(TUTOR_PREFERENCES),
  note: text(300).optional(),
  contactNo: phone,
  guardianOrAdult: adult,
});
const profileSchema = z.object({
  gender: z.enum(["female", "male", "unsaid"]),
  institution: required(100, "প্রতিষ্ঠানের নাম লেখো"),
  department: required(80, "বিভাগের নাম লেখো"),
  level: required(60, "কোন বর্ষে বা কী পাস, লেখো"),
  experienceYears: z.number().int().min(0).max(40),
  classes: some([...TUITION_CLASSES], "অন্তত একটা শ্রেণি বেছে নাও"),
  subjects: some([...TUITION_SUBJECTS], "অন্তত একটা বিষয় বেছে নাও"),
  modes: some([...TUITION_MODES], "কোথায় পড়াবে বেছে নাও"),
  area,
  about: text(400).optional(),
  contactNo: phone,
  listed: z.boolean(),
  adult,
});
const applySchema = z.object({ message: required(300, "দুই লাইনে লেখো কেন তুমি").refine((v) => v.length >= 10, "আরেকটু লেখো") });
const reviewSchema = z
  .object({ status: z.enum(["published", "rejected"]), rejectReason: z.string().trim().max(300).optional() })
  .strict();

// ── Routes ───────────────────────────────────────────────────────────────

type Handler = (req: Request, res: Response) => Promise<unknown>;
const run = (handler: Handler, statusCode = 200) =>
  catchAsync(async (req: Request, res: Response) => {
    if (req.params.id) id.parse(req.params.id);
    // Answers for a signed-in person must never sit in a shared cache.
    if (req.headers.authorization) res.set("Cache-Control", "private, no-store");
    const data = await handler(req, res);
    sendResponse(res, { statusCode, success: true, message: "OK", data });
  });
const cached: (handler: Handler) => Handler = (handler) => async (req, res) => {
  if (!req.headers.authorization) res.set("Cache-Control", "public, max-age=30, s-maxage=60, stale-while-revalidate=60");
  return handler(req, res);
};

router.get("/", run(cached((req) => service.listPosts(req.query))));
router.get("/tutors", run(cached((req) => service.listTutors(req.query))));

router.get("/admin/posts", adminOnly, run((req) => service.adminPosts(req.query)));
router.get("/admin/tutors", adminOnly, run((req) => service.adminTutors(req.query)));
router.patch("/admin/posts/:id", adminOnly, validateRequest(reviewSchema), run((req) => service.reviewPost(req.params.id, req.body.status, req.body.rejectReason)));
router.patch("/admin/tutors/:id", adminOnly, validateRequest(reviewSchema), run((req) => service.reviewTutor(req.params.id, req.body.status, req.body.rejectReason)));

router.get("/mine/posts", anyUser, run((req) => service.myPosts(req.user.id)));
router.get("/mine/applications", anyUser, run((req) => service.myApplications(req.user.id)));
router.get("/mine/profile", anyUser, run((req) => service.myProfile(req.user.id)));
router.put(
  "/mine/profile",
  anyUser,
  writeLimiter,
  validateRequest(profileSchema),
  run((req) => {
    const { adult: _agreed, ...input } = req.body;
    return service.saveProfile(req.user.id, input);
  })
);

const postInput = (req: Request) => {
  const { guardianOrAdult: _agreed, ...input } = req.body;
  return input;
};
router.post("/", anyUser, writeLimiter, validateRequest(postSchema), run((req) => service.createPost(req.user.id, postInput(req)), 201));
router.get("/:id", run((req) => service.getPost(req.params.id)));
router.get("/:id/mine", anyUser, run((req) => service.getOwnPost(req.user.id, req.params.id)));
router.get("/:id/me", anyUser, run((req) => service.viewerState(req.user.id, req.params.id)));
router.put("/:id", anyUser, writeLimiter, validateRequest(postSchema), run((req) => service.updatePost(req.user.id, req.params.id, postInput(req))));
router.post("/:id/close", anyUser, run((req) => service.closePost(req.user.id, req.params.id)));
router.get("/:id/applicants", anyUser, run((req) => service.applicants(req.user.id, req.params.id)));
router.post(
  "/:id/choose",
  anyUser,
  validateRequest(z.object({ applicationId: id.nullable() })),
  run((req) => service.choose(req.user.id, req.params.id, req.body.applicationId))
);
router.post("/:id/invite", anyUser, writeLimiter, validateRequest(z.object({ tutorId: id })), run((req) => service.invite(req.user.id, req.params.id, req.body.tutorId)));
router.post("/:id/apply", anyUser, writeLimiter, validateRequest(applySchema), run((req) => service.apply(req.user.id, req.params.id, req.body.message), 201));
router.delete("/:id/apply", anyUser, run((req) => service.withdraw(req.user.id, req.params.id)));
router.post(
  "/:id/report",
  anyUser,
  writeLimiter,
  validateRequest(z.object({ reason: z.enum(REPORT_REASONS), detail: z.string().trim().max(300).optional() })),
  run((req) => service.report(req.user.id, req.params.id, req.body))
);

export const tuitionRoutes = router;
