import { Request, Response, Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { Auth } from "../../middlewares/auth";
import validateRequest from "../../middlewares/validateRequest";
import catchAsync from "../../utils/catchAsync";
import { CONTACT_MESSAGE, noContact } from "../../utils/publicText";
import sendResponse from "../../utils/sendResponse";
import { USER_ROLE } from "../user/user.interface";
import { SHELF_GENRES, SHELF_STATUSES } from "./shelfBook.model";
import { shelfBookService as service } from "./shelfBook.service";

const router = Router();
const adminOnly = Auth(USER_ROLE.admin, USER_ROLE.superAdmin);
// No login needed, so this counts per address. Phones share addresses: keep it roomy.
const addLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "অনেক বেশি অনুরোধ। কিছুক্ষণ পরে আবার চেষ্টা করো।" },
});

const fields = {
  title: z.string().trim().min(1, "বইয়ের নাম লেখো।").max(120, "নামটা একটু ছোট করো।").refine(noContact, CONTACT_MESSAGE),
  author: z.string().trim().min(2, "লেখকের নাম লেখো।").max(80, "নামটা একটু ছোট করো।").refine(noContact, CONTACT_MESSAGE),
  genre: z.enum(SHELF_GENRES, { errorMap: () => ({ message: "কোন থাকে যাবে, বলো।" }) }),
};
const addSchema = z.object(fields).strict();
const reviewSchema = z.object({ ...fields, status: z.enum(SHELF_STATUSES) }).strict();
const id = z.string().regex(/^[0-9a-f]{24}$/i, "ভুল লিংক");

const run = (handler: (req: Request) => Promise<unknown>, cache = "private, no-store") =>
  catchAsync(async (req: Request, res: Response) => {
    if (req.params.id) id.parse(req.params.id);
    const data = await handler(req);
    res.set("Cache-Control", cache);
    sendResponse(res, { statusCode: 200, success: true, message: "OK", data });
  });

router.get("/", run(() => service.list(), "public, max-age=60, s-maxage=300, stale-while-revalidate=600"));
router.post("/", addLimiter, validateRequest(addSchema), run((req) => service.add(req.body)));
router.get("/admin", adminOnly, run((req) => service.adminList(req.query)));
router.patch("/admin/:id", adminOnly, validateRequest(reviewSchema), run((req) => service.review(req.params.id, req.body)));

export const shelfBookRoutes = router;
