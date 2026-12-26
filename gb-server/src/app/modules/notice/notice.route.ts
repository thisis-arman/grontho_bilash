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
const fields = {
  title: z.string().trim().min(8, "The title is too short").max(600),
  type: z.enum(NOTICE_TYPES),
  audiences: z.array(z.enum(NOTICE_AUDIENCES)).max(NOTICE_AUDIENCES.length),
  deadline: day.nullable().optional(),
  sector: z.enum(JOB_SECTORS).nullable().optional(),
  education: z.array(z.enum(JOB_EDUCATION)).max(JOB_EDUCATION.length).optional(),
  posts: z.number().int().min(1).max(1_000_000).nullable().optional(),
};
const updateSchema = z.object(fields).partial();
const manualSchema = z.object({
  ...fields,
  url: z.string().trim().max(1000).url("Paste the full link").refine((u) => /^https?:\/\//i.test(u), "Paste the full link"),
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
