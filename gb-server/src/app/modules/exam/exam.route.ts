import { Request, Response, Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { Auth } from "../../middlewares/auth";
import validateRequest from "../../middlewares/validateRequest";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { USER_ROLE } from "../user/user.interface";
import { EXAMS, EXAM_STATUSES, SUBJECTS } from "./exam.model";
import { examService as service } from "./exam.service";

const router = Router();
const anyUser = Auth(USER_ROLE.user, USER_ROLE.admin, USER_ROLE.superAdmin);
const adminOnly = Auth(USER_ROLE.admin, USER_ROLE.superAdmin);
const reportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "অনেকবার পাঠিয়েছ। একটু পরে আবার চেষ্টা করো।" },
});

const choice = z.number().int().min(0).max(4);
const objectId = z.string().regex(/^[0-9a-f]{24}$/i, "ভুল লিংক");
const reportSchema = z.object({ text: z.string().trim().min(3, "কী ভুল, একটু লেখো।").max(500, "লেখাটা একটু ছোট করো।") });
const finishSchema = z.object({ answers: z.record(objectId, choice).refine((a) => Object.keys(a).length <= 500), seconds: z.number().int().min(0).max(86_400) });
const practiseSchema = z.object({ choice });

const paperSchema = z.object({
  exam: z.enum(EXAMS),
  title: z.string().trim().min(3).max(120),
  slug: z.string().trim().max(80).optional(),
  date: z.coerce.date(),
  minutes: z.number().int().min(1).max(600),
  total: z.number().int().min(1).max(500),
  negative: z.number().min(0).max(1),
  status: z.enum(EXAM_STATUSES),
});
const question = z.object({
  no: z.number().int().min(1).max(500),
  subject: z.enum(SUBJECTS),
  text: z.string().trim().min(1).max(1500),
  options: z.array(z.string().trim().min(1).max(400)).min(2).max(5),
  answer: choice.nullable(),
  why: z.string().trim().max(2000).default(""),
  figure: z.string().trim().max(12000).regex(/^(<svg[\s>][\s\S]*<\/svg>)?$/, "The drawing must be one <svg>.").optional(),
});
const addSchema = z.object({ questions: z.array(question.refine((q) => q.answer === null || q.answer < q.options.length, "The answer is not one of the options")).min(1).max(200) });
// No default for `why` here: leaving it out must not wipe it.
const editSchema = question.extend({ why: z.string().trim().max(2000) }).partial().extend({ status: z.enum(EXAM_STATUSES).optional(), clearReports: z.boolean().optional() });

const run = (handler: (req: Request) => Promise<unknown>, statusCode = 200) =>
  catchAsync(async (req: Request, res: Response) => {
    if (req.params.id) objectId.parse(req.params.id);
    if (req.headers.authorization) res.set("Cache-Control", "private, no-store");
    else if (req.method === "GET") res.set("Cache-Control", "public, max-age=0, s-maxage=60, stale-while-revalidate=300");
    sendResponse(res, { statusCode, success: true, message: "OK", data: await handler(req) });
  });
const savePaper = (req: Request) => {
  const { slug, ...input } = req.body;
  return service.savePaper(req.params.id, input, slug || input.title);
};

router.get("/", run(() => service.list()));
router.get("/mine", anyUser, run((req) => service.mine(req.user.id)));
router.get("/mine/mistakes", anyUser, run((req) => service.mistakes(req.user.id)));
router.get("/admin/papers", adminOnly, run(() => service.adminPapers()));
router.post("/admin/papers", adminOnly, validateRequest(paperSchema), run(savePaper, 201));
router.put("/admin/papers/:id", adminOnly, validateRequest(paperSchema), run(savePaper));
router.get("/admin/papers/:id/questions", adminOnly, run((req) => service.adminQuestions(req.params.id, req.query)));
router.post("/admin/papers/:id/questions", adminOnly, validateRequest(addSchema), run((req) => service.addQuestions(req.params.id, req.body.questions), 201));
router.patch("/admin/questions/:id", adminOnly, validateRequest(editSchema), run((req) => service.updateQuestion(req.user.id, req.params.id, req.body)));
router.delete("/admin/questions/:id", adminOnly, run((req) => service.removeQuestion(req.params.id)));
router.post("/questions/:id/report", reportLimiter, validateRequest(reportSchema), run((req) => service.report(req.params.id, req.body.text)));
router.post("/questions/:id/practise", anyUser, validateRequest(practiseSchema), run((req) => service.practise(req.user.id, req.params.id, req.body.choice)));
router.get("/:slug", run((req) => service.getOne(req.params.slug.toLowerCase())));
router.post("/:slug/finish", anyUser, validateRequest(finishSchema), run((req) => service.finish(req.user.id, req.params.slug.toLowerCase(), req.body.answers, req.body.seconds), 201));

export const examRoutes = router;
