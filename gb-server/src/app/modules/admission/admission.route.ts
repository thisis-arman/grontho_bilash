import { Router } from "express";
import httpStatus from "http-status";
import { z } from "zod";
import AppError from "../../errors/AppError";
import { Auth } from "../../middlewares/auth";
import validateRequest from "../../middlewares/validateRequest";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { USER_ROLE } from "../user/user.interface";
import { ADMISSION_2026 } from "./admission.data";
import { AdmissionUnitModel, UNIT_STATUSES } from "./admission.model";

const router = Router();
const adminOnly = Auth(USER_ROLE.admin, USER_ROLE.superAdmin);
const ok = (res: Parameters<typeof sendResponse>[0], data: unknown, message: string) =>
  sendResponse(res, { statusCode: 200, success: true, message, data });

const gpa = z.number().min(0).max(5);
const updateSchema = z.object({
  applyEnd: z.string().regex(/^\d{4}-\d\d-\d\d$/, "Choose a date"),
  exam: z.string().trim().min(2).max(80),
  fee: z.number().int().min(0).max(20000).nullable(),
  rules: z.array(z.object({ minSsc: gpa, minHsc: gpa, minTotal: z.number().min(0).max(10) })).min(1).max(5),
});
const statusSchema = z.object({
  ids: z.array(z.string().regex(/^[0-9a-f]{24}$/i)).min(1).max(200),
  status: z.enum(UNIT_STATUSES),
});

router.get(
  "/",
  catchAsync(async (_req, res) => {
    res.set("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
    ok(res, await AdmissionUnitModel.find({ status: "published" }).sort("order").select("-status -createdAt -updatedAt -__v").lean(), "Units");
  })
);

router.get("/admin/all", adminOnly, catchAsync(async (_req, res) => ok(res, await AdmissionUnitModel.find().sort("order").lean(), "Units")));

// Adds units that are not saved yet, as drafts. Saved units keep their edits.
router.post(
  "/admin/import",
  adminOnly,
  catchAsync(async (_req, res) => {
    const result = await AdmissionUnitModel.bulkWrite(
      ADMISSION_2026.map((unit) => ({
        updateOne: { filter: { key: unit.key }, update: { $setOnInsert: { ...unit, status: "draft" as const } }, upsert: true },
      }))
    );
    ok(res, { added: result.upsertedCount }, "Imported");
  })
);

router.post(
  "/admin/status",
  adminOnly,
  validateRequest(statusSchema),
  catchAsync(async (req, res) => {
    const result = await AdmissionUnitModel.updateMany({ _id: { $in: req.body.ids } }, { status: req.body.status });
    ok(res, { changed: result.modifiedCount }, "Updated");
  })
);

router.patch(
  "/admin/:id",
  adminOnly,
  validateRequest(updateSchema),
  catchAsync(async (req, res) => {
    const unit = /^[0-9a-f]{24}$/i.test(req.params.id) ? await AdmissionUnitModel.findById(req.params.id) : null;
    if (!unit) throw new AppError(httpStatus.NOT_FOUND, "Unit not found");
    const body = updateSchema.parse(req.body);
    if (body.rules.length !== unit.rules.length) throw new AppError(httpStatus.BAD_REQUEST, "The rules changed meanwhile. Reload and try again.");
    unit.applyEnd = new Date(`${body.applyEnd}T23:59:59+06:00`);
    unit.exam = body.exam;
    unit.fee = body.fee ?? undefined;
    body.rules.forEach((r, i) => Object.assign(unit.rules[i], r));
    unit.markModified("rules");
    unit.checkedAt = new Date();
    ok(res, await unit.save(), "Saved");
  })
);

export const admissionRoutes = router;
