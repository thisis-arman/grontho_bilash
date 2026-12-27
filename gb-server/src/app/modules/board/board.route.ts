import { timingSafeEqual } from "crypto";
import { Request, Response, Router } from "express";
import rateLimit from "express-rate-limit";
import httpStatus from "http-status";
import { z } from "zod";
import AppError from "../../errors/AppError";
import { Auth } from "../../middlewares/auth";
import validateRequest from "../../middlewares/validateRequest";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { USER_ROLE } from "../user/user.interface";
import { sendDailyMails } from "./board.mail";
import { BOARDS, FINISHED, INTERESTS, LEVELS } from "./board.model";
import { boardService, StudyInput } from "./board.service";

const router = Router();
const anyUser = Auth(USER_ROLE.user, USER_ROLE.admin, USER_ROLE.superAdmin);

const run = (work: (req: Request) => Promise<unknown>) =>
  catchAsync(async (req: Request, res: Response) => {
    res.set("Cache-Control", "private, no-store");
    sendResponse(res, { statusCode: 200, success: true, message: "Board", data: await work(req) });
  });

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "একটু বেশি তাড়াতাড়ি হয়ে যাচ্ছে। কিছুক্ষণ পরে আবার চেষ্টা করো।" },
});

const studySchema = z
  .object({
    level: z.enum(LEVELS),
    university: z.enum(["nu", "other"]).optional(),
    department: z.string().max(90).optional(),
    year: z.number().int().min(1).max(4).optional(),
    board: z.enum(BOARDS).optional(),
    finished: z.enum(FINISHED).optional(),
    interests: z.array(z.enum(INTERESTS)).max(INTERESTS.length),
  })
  .superRefine((s, ctx) => {
    const need = (ok: unknown, path: string, message: string) => ok || ctx.addIssue({ code: "custom", path: [path], message });
    if (s.level === "honours" || s.level === "degree") need(s.year, "year", "কোন বর্ষে পড়ো, সেটা দাও");
    if (["honours", "degree", "masters"].includes(s.level)) need(s.university, "university", "কোথায় পড়ো, সেটা দাও");
    if (s.level === "honours" && s.university === "nu") need(s.department, "department", "কোন বিষয়ে পড়ো, সেটা দাও");
    if (s.level === "degree") need((s.year ?? 1) <= 3, "year", "ডিগ্রি ৩ বছরের");
    if (s.level === "done") need(s.finished, "finished", "সবশেষ কী পাশ করেছ, সেটা দাও");
  });

// Only the answers that belong to the chosen level are kept.
const tidy = (s: z.infer<typeof studySchema>): StudyInput => {
  const college = ["honours", "degree", "masters"].includes(s.level);
  return {
    level: s.level,
    university: college ? s.university : undefined,
    department: s.level === "honours" && s.university === "nu" ? s.department : undefined,
    year: s.level === "honours" || s.level === "degree" ? s.year : undefined,
    board: s.level === "ssc" || s.level === "hsc" ? s.board : undefined,
    finished: s.level === "done" ? s.finished : undefined,
    interests: [...new Set(s.interests)],
  };
};

const realDay = z
  .string()
  .regex(/^\d{4}-\d\d-\d\d$/, "তারিখ দাও")
  .refine((d) => !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d), "তারিখটা ঠিক নেই");
const examsSchema = z.object({
  ownExams: z.array(z.object({ title: z.string().trim().min(1, "পরীক্ষার নাম লেখো").max(100, "নামটা খুব বড়"), date: realDay })).max(40, "একসাথে ৪০টা পরীক্ষা রাখা যায়"),
  hideRoutine: z.boolean(),
});
const alertsSchema = z.object({
  emailOn: z.boolean(),
  alerts: z.object({ exam: z.boolean(), deadline: z.boolean(), notices: z.boolean(), jobs: z.boolean(), books: z.boolean() }),
});

const idOf = (value: unknown) => {
  if (typeof value !== "string" || !/^[0-9a-f]{24}$/i.test(value)) throw new AppError(httpStatus.BAD_REQUEST, "ভুল আইডি");
  return value.toLowerCase();
};

router.get("/", anyUser, run((req) => boardService.getBoard(req.user.id)));
router.put("/study", anyUser, limiter, run((req) => boardService.saveStudy(req.user.id, tidy(studySchema.parse(req.body)))));
router.put("/exams", anyUser, limiter, validateRequest(examsSchema), run((req) => boardService.saveExams(req.user.id, req.body)));
router.put("/alerts", anyUser, limiter, validateRequest(alertsSchema), run((req) => boardService.saveAlerts(req.user.id, req.body)));

router.get("/saved", anyUser, run((req) => boardService.savedIds(req.user.id)));
router.put("/saved/:id", anyUser, limiter, run((req) => boardService.save(req.user.id, idOf(req.params.id))));
router.delete("/saved/:id", anyUser, limiter, run((req) => boardService.unsave(req.user.id, idOf(req.params.id))));

// From the link in an email, and from the mail app's own "unsubscribe" button.
router.post("/email-off", limiter, run((req) => boardService.stopEmails(idOf(req.query.u), String(req.query.t ?? ""))));

// Called by the timers in vercel.json. Vercel sends CRON_SECRET with each call.
router.get(
  "/cron",
  run(async (req) => {
    const secret = process.env.CRON_SECRET;
    const given = Buffer.from(req.headers.authorization ?? "");
    const expected = Buffer.from(`Bearer ${secret}`);
    if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) throw new AppError(httpStatus.UNAUTHORIZED, "Not allowed");
    return sendDailyMails();
  })
);

export const boardRoutes = router;
