import { Request, Response, Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { Auth } from "../../middlewares/auth";
import validateRequest from "../../middlewares/validateRequest";
import catchAsync from "../../utils/catchAsync";
import { CONTACT_MESSAGE, noContact } from "../../utils/publicText";
import sendResponse from "../../utils/sendResponse";
import { USER_ROLE } from "../user/user.interface";
import { REQUEST_KINDS } from "./bookRequest.model";
import { bookRequestService as service } from "./bookRequest.service";

const router = Router();
const anyUser = Auth(USER_ROLE.user, USER_ROLE.admin, USER_ROLE.superAdmin);
const adminOnly = Auth(USER_ROLE.admin, USER_ROLE.superAdmin);
// Counted per account: many phones share one mobile address. Always after anyUser.
const writeLimiter = rateLimit({
  keyGenerator: (req) => req.user.id,
  windowMs: 60 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "অনেক বেশি অনুরোধ। কিছুক্ষণ পরে আবার চেষ্টা করো।" },
});

const fields = {
  title: z.string().trim().min(3, "বইয়ের নাম লেখো।").max(120, "নামটা একটু ছোট করো।").refine(noContact, CONTACT_MESSAGE),
  author: z.string().trim().max(100, "লেখাটা একটু ছোট করো।").refine(noContact, CONTACT_MESSAGE).optional(),
  kind: z.enum(REQUEST_KINDS, { errorMap: () => ({ message: "কোন ধরনের বই, বলো।" }) }),
  maxPrice: z.number().int().min(20, "কমপক্ষে ২০ টাকা লেখো।").max(20_000, "দামটা আবার দেখো।"),
  area: z.object({ district: z.string().max(40), upazila: z.string().max(60).optional() }),
};
const createSchema = z.object({ ...fields, anyway: z.boolean().optional() });
const updateSchema = z.object(fields);
const reviewSchema = z.object({ status: z.enum(["published", "rejected"]), rejectReason: z.string().trim().max(300).optional() }).strict();
const id = z.string().regex(/^[0-9a-f]{24}$/i, "ভুল লিংক");

const run = (handler: (req: Request) => Promise<unknown>, statusCode = 200) =>
  catchAsync(async (req: Request, res: Response) => {
    if (req.params.id) id.parse(req.params.id);
    // Answers for a signed-in person must never sit in a shared cache.
    if (req.headers.authorization) res.set("Cache-Control", "private, no-store");
    else if (req.method === "GET") res.set("Cache-Control", "public, max-age=30, s-maxage=60, stale-while-revalidate=60");
    sendResponse(res, { statusCode, success: true, message: "OK", data: await handler(req) });
  });

router.get("/", run((req) => service.list(req.query)));
router.post("/", anyUser, writeLimiter, validateRequest(createSchema), run((req) => service.create(req.user.id, req.body), 201));
router.get("/mine", anyUser, run((req) => service.mine(req.user.id)));
router.get("/admin", adminOnly, run((req) => service.adminList(req.query)));
router.patch("/admin/:id", adminOnly, validateRequest(reviewSchema), run((req) => service.review(req.params.id, req.body.status, req.body.rejectReason)));
router.get("/:id", run((req) => service.getOne(req.params.id)));
router.put("/:id", anyUser, writeLimiter, validateRequest(updateSchema), run((req) => service.update(req.user.id, req.params.id, req.body)));
router.post("/:id/close", anyUser, run((req) => service.close(req.user.id, req.params.id)));
router.post("/:id/join", anyUser, writeLimiter, run((req) => service.join(req.user.id, req.params.id)));
router.delete("/:id/join", anyUser, run((req) => service.leave(req.user.id, req.params.id)));

export const bookRequestRoutes = router;
