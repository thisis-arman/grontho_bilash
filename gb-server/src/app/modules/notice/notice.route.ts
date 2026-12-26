import { timingSafeEqual } from "crypto";
import { Router } from "express";
import httpStatus from "http-status";
import { z } from "zod";
import AppError from "../../errors/AppError";
import { Auth } from "../../middlewares/auth";
import validateRequest from "../../middlewares/validateRequest";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { USER_ROLE } from "../user/user.interface";
import { JOB_EDUCATION, JOB_SECTORS, NOTICE_AUDIENCES, NOTICE_STATUSES, NOTICE_TYPES } from "./notice.model";
import { noticeService } from "./notice.service";

const router = Router();
const adminOnly = Auth(USER_ROLE.admin, USER_ROLE.superAdmin);
const ok = (res: Parameters<typeof sendResponse>[0], data: unknown, message: string, statusCode = 200) =>
  sendResponse(res, { statusCode, success: true, message, data });

const day = z.string().regex(/^\d{4}-\d\d-\d\d$/, "Choose a date").pipe(z.coerce.date());
const webLink = z.string().trim().max(1000).url("Paste the full link").refine((u) => /^https?:\/\//i.test(u), "Paste the full link");
const amount = (max: number) => z.number().int().min(1).max(max).nullable().optional();
const text = (max: number) => z.string().trim().max(max).optional();
const detailsSchema = z.object({
  employer: text(100),
  positions: z
    .array(
      z
        .object({ name: z.string().trim().min(2, "Write the name of each post").max(150), posts: amount(1_000_000), grade: amount(20), payMin: amount(10_000_000), payMax: amount(10_000_000), education: text(300) })
        .refine((p) => !p.payMin || !p.payMax || p.payMin <= p.payMax, "The lowest pay is more than the highest")
    )
    .max(80),
  ageMin: amount(99),
  ageMax: amount(99),
  applyFrom: day.nullable().optional(),
  closingTime: text(40),
  applyUrl: webLink.or(z.literal("")).optional(),
  fee: text(200),
  experience: text(200),
  salary: text(120),
  educationText: text(300),
  place: text(150),
  note: text(1000),
}).refine((d) => !d.ageMin || !d.ageMax || d.ageMin <= d.ageMax, "The lowest age is more than the highest");
const fields = {
  title: z.string().trim().min(8, "The title is too short").max(600),
  type: z.enum(NOTICE_TYPES),
  audiences: z.array(z.enum(NOTICE_AUDIENCES)).max(NOTICE_AUDIENCES.length),
  deadline: day.nullable().optional(),
  sector: z.enum(JOB_SECTORS).nullable().optional(),
  education: z.array(z.enum(JOB_EDUCATION)).max(JOB_EDUCATION.length).optional(),
  posts: amount(1_000_000),
  details: detailsSchema.nullable().optional(),
};
const updateSchema = z.object(fields).partial();
const manualSchema = z.object({
  ...fields,
  url: webLink,
  sourceName: z.string().trim().min(2, "Who published it?").max(80),
  noticeDate: day,
});
const statusSchema = z.object({
  ids: z.array(z.string().regex(/^[0-9a-f]{24}$/i)).min(1).max(100),
  status: z.enum(NOTICE_STATUSES),
});

// ── Public ───────────────────────────────────────────────────────────────

router.get(
  "/",
  catchAsync(async (req, res) => {
    res.set("Cache-Control", "public, max-age=60, s-maxage=120, stale-while-revalidate=600");
    ok(res, await noticeService.listPublished(req.query), "Notices");
  })
);

router.get(
  "/jobs",
  catchAsync(async (req, res) => {
    res.set("Cache-Control", "public, max-age=60, s-maxage=120, stale-while-revalidate=600");
    ok(res, await noticeService.listJobs(req.query), "Jobs");
  })
);

router.get(
  "/jobs/:id",
  catchAsync(async (req, res) => {
    const job = await noticeService.getJob(req.params.id);
    res.set("Cache-Control", "public, max-age=60, s-maxage=120, stale-while-revalidate=600");
    ok(res, job, "Job");
  })
);

// Called by the timers in vercel.json. Vercel sends CRON_SECRET with each call.
const sameSecret = (given: string, secret: string) => {
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
};
router.get(
  "/cron",
  catchAsync(async (req, res) => {
    const secret = process.env.CRON_SECRET;
    if (!secret || !sameSecret(req.headers.authorization ?? "", `Bearer ${secret}`)) {
      throw new AppError(httpStatus.UNAUTHORIZED, "Not allowed");
    }
    res.set("Cache-Control", "no-store");
    ok(res, await noticeService.collect(60 * 60_000), "Collected");
  })
);

// ── Admin ────────────────────────────────────────────────────────────────

router.get("/admin/all", adminOnly, catchAsync(async (req, res) => ok(res, await noticeService.listForAdmin(req.query), "Notices")));
router.get("/admin/sources", adminOnly, catchAsync(async (_req, res) => ok(res, await noticeService.sourceStates(), "Sources")));
router.post("/admin/collect", adminOnly, catchAsync(async (_req, res) => ok(res, await noticeService.collect(30_000), "Collected")));
router.post(
  "/admin/status",
  adminOnly,
  validateRequest(statusSchema),
  catchAsync(async (req, res) => ok(res, await noticeService.setStatus(req.body.ids, req.body.status), "Updated"))
);
router.post(
  "/admin",
  adminOnly,
  validateRequest(manualSchema),
  catchAsync(async (req, res) => ok(res, await noticeService.addManual(req.body), "Notice added", 201))
);
router.patch(
  "/admin/:id",
  adminOnly,
  validateRequest(updateSchema),
  catchAsync(async (req, res) => ok(res, await noticeService.update(req.params.id, req.body), "Notice updated"))
);

export const noticeRoutes = router;
