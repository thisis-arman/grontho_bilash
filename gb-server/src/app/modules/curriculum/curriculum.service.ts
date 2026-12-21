import httpStatus from "http-status";
import { Types } from "mongoose";
import slugify from "slugify";
import AppError from "../../errors/AppError";
import { escapeRegex } from "../../utils/content";
import { normalizeQuery } from "../../utils/searchText";
import { CurriculumModel, TCurriculum, TCurriculumYear } from "./curriculum.model";
import nuHonours2024 from "./data/nuHonours2024";
import { NU_HONOURS_4TH_YEAR_2013 } from "./data/nuHonours4thYear2013";
import { firstYearCredits, firstYearListCode, firstYearListFor, inFirstYearList, newFirstYearCode } from "./data/nuHonours1stYearCodes2025";

type CurriculumInput = Partial<Omit<TCurriculum, "slug" | "isDeleted">>;

const PUBLIC_FILTER = { status: "published", isDeleted: false };

const makeSlug = (c: { institution: string; level: string; program: string; department: string }) => {
  const short = /national university/i.test(c.institution) ? "nu" : c.institution;
  return slugify(`${short} ${c.level} ${c.program} ${c.department}`, { lower: true, strict: true }).slice(0, 90);
};

const sortYears = (years: TCurriculumYear[] = []) => [...years].sort((a, b) => a.year - b.year);

const getOrThrow = async (id: string) => {
  if (!Types.ObjectId.isValid(id)) throw new AppError(httpStatus.BAD_REQUEST, "Invalid ID");
  const doc = await CurriculumModel.findOne({ _id: id, isDeleted: false });
  if (!doc) throw new AppError(httpStatus.NOT_FOUND, "Department not found");
  return doc;
};

// Small cache: the catalogue changes rarely and is read on many pages.
let listCache: { at: number; data: unknown } | null = null;
const LIST_MS = 5 * 60_000;
const clearCache = () => {
  listCache = null;
};

// ── Public ───────────────────────────────────────────────────────────────

// Every published department, without the course lists (small payload).
const listPublished = async () => {
  if (listCache && Date.now() - listCache.at < LIST_MS) return listCache.data;
  const docs = await CurriculumModel.find(PUBLIC_FILTER)
    .select("slug institution institutionBn level program programName programNameBn department departmentBn years.year years.session years.courses.code")
    .sort({ program: 1, department: 1 })
    .lean();
  const data = docs.map(({ years, ...d }) => ({
    ...d,
    years: sortYears(years).map((y) => ({ year: y.year, session: y.session, courseCount: y.courses?.length ?? 0 })),
  }));
  listCache = { at: Date.now(), data };
  return data;
};

const getBySlug = async (slug: string) => {
  const doc = await CurriculumModel.findOne({ ...PUBLIC_FILTER, slug }).lean();
  if (!doc) throw new AppError(httpStatus.NOT_FOUND, "বিভাগটি পাওয়া যায়নি");
  return { ...doc, years: sortYears(doc.years) };
};

// Courses matching a code or title, for the course picker and site search.
const searchCourses = async (raw: unknown, limit = 20) => {
  const q = normalizeQuery(raw);
  if (q.length < 2) return [];
  const pattern = escapeRegex(q);
  const docs = await CurriculumModel.find({
    ...PUBLIC_FILTER,
    $or: [
      { "years.courses.title": { $regex: pattern, $options: "i" } },
      { "years.courses.code": { $regex: `^${pattern}` } },
      { "years.courses.formerCode": { $regex: `^${pattern}` } },
      { department: { $regex: pattern, $options: "i" } },
      { departmentBn: { $regex: pattern, $options: "i" } },
    ],
  })
    .select("slug program department departmentBn years")
    .limit(40)
    .lean();

  const lower = q.toLowerCase();
  const out: { code?: string; title: string; year: number; program: string; department: string; departmentBn: string; slug: string }[] = [];
  const seen = new Set<string>();
  for (const d of docs) {
    for (const y of d.years) {
      for (const c of y.courses) {
        const hit = c.title.toLowerCase().includes(lower) || (c.code ?? "").startsWith(q) || (c.formerCode ?? "").startsWith(q);
        const key = `${c.code ?? c.title}|${d.slug}`;
        if (!hit || seen.has(key)) continue;
        seen.add(key);
        out.push({ code: c.code, title: c.title, year: y.year, program: d.program, department: d.department, departmentBn: d.departmentBn, slug: d.slug });
        if (out.length >= limit) return out;
      }
    }
  }
  return out;
};

// ── Admin ────────────────────────────────────────────────────────────────

const listForAdmin = () =>
  CurriculumModel.find({ isDeleted: false })
    .select("slug institution level program department departmentBn status years.year years.courses.code updatedAt")
    .sort({ program: 1, department: 1 })
    .lean();

const create = async (payload: CurriculumInput) => {
  const base = {
    institution: payload.institution ?? "National University",
    level: payload.level ?? "Honours",
    program: payload.program ?? "",
    department: payload.department ?? "",
  };
  const slug = makeSlug(base);
  if (await CurriculumModel.exists({ slug, isDeleted: false })) {
    throw new AppError(httpStatus.CONFLICT, "This department already exists for this program.");
  }
  // A soft-deleted department with the same slug is revived instead.
  await CurriculumModel.deleteOne({ slug, isDeleted: true });
  const doc = await CurriculumModel.create({ ...payload, ...base, slug, years: sortYears(payload.years) });
  clearCache();
  return doc;
};

const update = async (id: string, payload: CurriculumInput) => {
  const doc = await getOrThrow(id);
  Object.assign(doc, payload);
  if (payload.years) doc.years = sortYears(payload.years);
  await doc.save();
  clearCache();
  return doc;
};

const remove = async (id: string) => {
  const doc = await getOrThrow(id);
  doc.isDeleted = true;
  await doc.save();
  clearCache();
  return null;
};

// Adds the bundled National University Honours catalogue (new curriculum,
// session 2024-2025). Only adds what is missing: departments that do not
// exist yet, and years a department does not have yet. Nothing the team has
// edited is overwritten.
// NU notice 6229 (30 Nov 2026): every Honours 1st year course code went from
// six to seven digits. Renumbers the 1st year of each department in the list,
// keeps the old code as formerCode, takes the list's credits, and fixes the
// few rows where GB's data disagreed with the list. Safe to run again.
const applyFirstYearCodeChange = async () => {
  const report = { departments: 0, renumbered: 0, notInList: [] as string[], skipped: [] as string[] };
  const docs = await CurriculumModel.find({ isDeleted: false, institution: "National University", level: "Honours" });
  for (const doc of docs) {
    const y1 = doc.years.find((y) => y.year === 1 && y.session === "2024-2025");
    if (!y1) continue;
    if (!firstYearListFor(doc.program, doc.department)) {
      report.skipped.push(doc.department);
      continue;
    }
    let changed = false;
    const courses = [];
    for (const c of y1.courses) {
      const old = c.code ?? "";
      // Physics listed a business course by mistake; NU's list has no such row.
      if (doc.department === "Physics" && old === "212607") { changed = true; continue; }
      if (/^\d{6}$/.test(old) && inFirstYearList(doc.program, doc.department, old)) {
        courses.push({ ...c, formerCode: firstYearListCode(old), code: newFirstYearCode(old), credits: firstYearCredits(doc.program, doc.department, old) });
        report.renumbered++;
        changed = true;
      } else {
        if (/^\d{6}$/.test(old)) report.notInList.push(`${doc.department} ${old}`);
        courses.push(c);
      }
    }
    if (doc.department === "Chemistry" && !courses.some((c) => c.formerCode === "212810" || c.code === "8212860")) {
      courses.push({ code: "8212860", formerCode: "212810", title: "Chemistry Practical-II: Inorganic Purification & Preparation of Salts, Elementary Crystal Chemistry", credits: 2, marks: null });
      changed = true;
    }
    if (changed) {
      y1.courses = courses as typeof y1.courses;
      doc.markModified("years");
      await doc.save();
      report.departments++;
    }
  }
  return report;
};

const importNuHonours = async () => {
  const seed = nuHonours2024;
  let departmentsAdded = 0;
  let yearsAdded = 0;
  for (const seedDept of seed.departments) {
    // The new curriculum has no 4th year yet; current 4th-year students
    // follow the 2013-2014 one.
    const old4th = NU_HONOURS_4TH_YEAR_2013[`${seedDept.program}/${seedDept.department}`];
    const d = old4th && !seedDept.years.some((y) => y.year === 4) ? { ...seedDept, years: [...seedDept.years, old4th] } : seedDept;
    const program = seed.programs[d.program];
    const base = { institution: seed.institution, level: seed.level, program: d.program, department: d.department };
    const slug = makeSlug(base);
    const existing = await CurriculumModel.findOne({ slug, isDeleted: false });
    if (!existing) {
      await CurriculumModel.deleteOne({ slug, isDeleted: true });
      await CurriculumModel.create({
        ...base,
        slug,
        institutionBn: seed.institutionBn,
        programName: program?.name ?? "",
        programNameBn: program?.nameBn ?? "",
        departmentBn: d.departmentBn,
        years: sortYears(d.years),
        status: "published",
      });
      departmentsAdded++;
      yearsAdded += d.years.length;
      continue;
    }
    const missing = d.years.filter((y) => !existing.years.some((e) => e.year === y.year));
    if (missing.length) {
      existing.years = sortYears([...existing.years, ...missing]);
      await existing.save();
      yearsAdded += missing.length;
    }
  }
  const codeChange = await applyFirstYearCodeChange();
  clearCache();
  return { departmentsAdded, yearsAdded, departmentsInDataset: seed.departments.length, source: seed.source, codeChange };
};

// Official downloads that come with the dataset (sample questions,
// compulsory-course syllabi).
const officialLinks = () => ({ source: nuHonours2024.source, note: nuHonours2024.note, extras: nuHonours2024.extras });

export const curriculumService = {
  listPublished,
  getBySlug,
  searchCourses,
  listForAdmin,
  getForAdmin: getOrThrow,
  create,
  update,
  remove,
  importNuHonours,
  officialLinks,
};
