import { Response, Router } from "express";
import catchAsync from "../../utils/catchAsync";
import { ProductModel } from "../book/product.model";
import { BlogModel } from "../blogs/blog.model";
import { SuggestionModel } from "../suggestion/suggestion.model";
import { BookListModel } from "../booklist/booklist.model";
import { CurriculumModel } from "../curriculum/curriculum.model";
import { NoticeModel } from "../notice/notice.model";
import { noticeService, openJobs } from "../notice/notice.service";
import { blogService } from "../blogs/blog.service";
import { blogPageHtml, getShell, renderMarkdown } from "../blogs/blog.page";
import { escapeHtml } from "../../utils/mailer";
import { bookRequestService } from "../bookRequest/bookRequest.service";
import { ExamPaperModel, ExamQuestionModel } from "../exam/exam.model";
import { examService } from "../exam/exam.service";
import { bookListMeta, bookRequestMeta, courseMeta, departmentMeta, examMeta, jobMeta, PageMeta, productMeta, SITE_URL, suggestionMeta, withMeta } from "./seo.meta";

const router = Router();

// Pages that always exist, with how much weight they carry.
const STATIC_PAGES: [string, string][] = [
  ["/", "1.0"],
  ["/notices", "0.8"],
  ["/jobs", "0.8"],
  ["/tuitions", "0.8"],
  ["/books", "0.9"],
  ["/book-requests", "0.7"],
  ["/bookshelf", "0.8"],
  ["/suggestions", "0.8"],
  ["/chapters/hsc-ict", "0.8"],
  ["/questions", "0.8"],
  ["/exams", "0.9"],
  ["/booklists", "0.8"],
  ["/courses", "0.8"],
  ["/blogs", "0.7"],
  ["/tools", "0.6"],
  ["/tools/admission-eligibility", "0.8"],
  ["/tools/cgpa-calculator", "0.6"],
  ["/tools/target-cgpa", "0.5"],
  ["/tools/attendance", "0.5"],
  ["/tools/focus-timer", "0.5"],
  ["/tools/gpa-calculator", "0.6"],
  ["/tools/grade-converter", "0.5"],
  ["/tools/age-calculator", "0.5"],
  ["/about", "0.4"],
  ["/faq", "0.4"],
  ["/contact", "0.3"],
  ["/careers", "0.2"],
  ["/privacy", "0.2"],
  ["/terms", "0.2"],
];

const escapeXml = (value: string) =>
  value.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c] as string));

const entry = (path: string, lastmod?: Date, priority?: string) =>
  `  <url><loc>${escapeXml(SITE_URL + path)}</loc>${
    lastmod ? `<lastmod>${lastmod.toISOString().slice(0, 10)}</lastmod>` : ""
  }${priority ? `<priority>${priority}</priority>` : ""}</url>`;

// Served at https://www.gronthobilash.com/sitemap.xml through a rewrite in
// gb-client/vercel.json, so search engines see every published listing,
// post and suggestion, not just the fixed pages.
router.get(
  "/sitemap.xml",
  catchAsync(async (_req, res) => {
    const [products, posts, suggestions, bookLists, departments, jobs, exams] = await Promise.all([
      ProductModel.find({ isDeleted: false, isPublished: true }, { slug: 1, updatedAt: 1 }).lean(),
      BlogModel.find({ isDeleted: false, status: "published" }, { slug: 1, updatedAt: 1 }).lean(),
      SuggestionModel.find({ isDeleted: false, status: "published" }, { slug: 1, updatedAt: 1, kind: 1 }).lean(),
      BookListModel.find({ isDeleted: false, status: "published" }, { slug: 1, updatedAt: 1 }).lean(),
      CurriculumModel.find({ isDeleted: false, status: "published" }, { slug: 1, updatedAt: 1, "years.courses.code": 1 }).lean(),
      // Only circulars with a list of posts: the others hold little to read.
      NoticeModel.find({ ...openJobs(), "details.positions.0": { $exists: true } }, { updatedAt: 1 }).lean(),
      // Papers with nothing to practise yet are left out.
      ExamQuestionModel.distinct("paper", { status: "published" }).then((ids) => ExamPaperModel.find({ _id: { $in: ids }, status: "published" }, { slug: 1, updatedAt: 1 }).lean()),
    ]);

    type Row = { slug: string; updatedAt?: Date; kind?: string };
    const lines = [
      ...STATIC_PAGES.map(([path, priority]) => entry(path, undefined, priority)),
      ...(products as Row[]).map((p) => entry(`/products/${p.slug}`, p.updatedAt, "0.8")),
      ...(posts as Row[]).map((p) => entry(`/blogs/${p.slug}`, p.updatedAt, "0.6")),
      ...(suggestions as Row[]).map((s) =>
        entry(`/${s.kind === "question" ? "questions" : "suggestions"}/${s.slug}`, s.updatedAt, "0.7")
      ),
      ...(bookLists as Row[]).map((l) => entry(`/booklists/${l.slug}`, l.updatedAt, "0.7")),
      ...(departments as Row[]).map((d) => entry(`/courses/${d.slug}`, d.updatedAt, "0.7")),
      ...(departments as (Row & { years?: { courses?: { code?: string }[] }[] })[]).flatMap((d) =>
        (d.years ?? []).flatMap((y) => y.courses ?? []).filter((c) => c.code).map((c) => entry(`/courses/${d.slug}/${c.code}`, d.updatedAt, "0.6"))
      ),
      ...(jobs as { _id: unknown; updatedAt?: Date }[]).map((j) => entry(`/jobs/${j._id}`, j.updatedAt, "0.7")),
      ...(exams as Row[]).map((e) => entry(`/exams/${e.slug}`, e.updatedAt, "0.8")),
    ];

    res
      .status(200)
      .type("application/xml")
      // Cached for an hour at the edge; new listings show up within that.
      .set("Cache-Control", "public, max-age=3600, s-maxage=3600")
      .send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${lines.join(
          "\n"
        )}\n</urlset>\n`
      );
  })
);

// These responses are pages of the website, not API replies: drop the API's
// strict security headers (the website sets none of these), or the page's own
// scripts and Cloudinary images are blocked.
const dropApiHeaders = (res: Response) => {
  for (const header of ["Content-Security-Policy", "Cross-Origin-Embedder-Policy", "Cross-Origin-Resource-Policy", "Cross-Origin-Opener-Policy", "Origin-Agent-Cluster"]) {
    res.removeHeader(header);
  }
};

// Full HTML for /blogs/:slug (rewritten here by gb-client/vercel.json), so
// crawlers that do not run JavaScript, AI assistants included, can read and
// quote the article. See blogs/blog.page.ts.
router.get(
  "/blog-page/:slug",
  catchAsync(async (req, res) => {
    const slug = String(req.params.slug).toLowerCase().slice(0, 200);
    const post = await blogService.getPublishedPage(slug);
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=120");
    dropApiHeaders(res);

    let shell: string | null = null;
    try {
      shell = await getShell();
    } catch {
      shell = null;
    }

    if (!post) {
      // Unknown post: the app shows its own "not found" page.
      res.status(404).send(shell ?? "<!doctype html><title>Not found</title>");
      return;
    }
    if (!shell) {
      // The site itself could not be reached: still serve the readable article.
      res.send(
        `<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(post.title)}</title></head><body><article><h1>${escapeHtml(post.title)}</h1>${renderMarkdown(post.content)}</article></body></html>`
      );
      return;
    }
    res.send(blogPageHtml(shell, post));
  })
);

// The app's HTML with the right title, description and link preview for every
// other page that comes from the database (rewritten here by vercel.json).
const findMeta = async (section: string, slug: string, code: string, year: number): Promise<PageMeta | null> => {
  if (section === "jobs") {
    const job = await noticeService.getJob(slug).catch((error) => {
      if (error?.statusCode === 404) return null;
      throw error;
    });
    return job && jobMeta(job);
  }
  if (section === "exams") {
    const exam = await examService.getOne(slug).catch((error) => {
      if (error?.statusCode === 404) return null;
      throw error;
    });
    return exam && examMeta(exam.paper);
  }
  if (section === "book-requests") {
    const request = await bookRequestService.getOne(slug).catch((error) => {
      if (error?.statusCode === 404) return null;
      throw error;
    });
    return request && bookRequestMeta(request);
  }
  const live = { slug, isDeleted: false, status: "published" };
  if (section === "products") {
    const product = await ProductModel.findOne({ slug, isDeleted: false, isPublished: true }).lean();
    return product && productMeta(product as unknown as Parameters<typeof productMeta>[0]);
  }
  if (section === "suggestions" || section === "questions") {
    // Records saved before `kind` existed are suggestions.
    const item = await SuggestionModel.findOne({ ...live, kind: section === "questions" ? "question" : { $ne: "question" } }).lean();
    return item && suggestionMeta(item);
  }
  if (section === "booklists") {
    const list = await BookListModel.findOne(live).lean();
    return list && bookListMeta(list);
  }
  const department = await CurriculumModel.findOne(live).lean();
  if (!department) return null;
  return code ? courseMeta(department, code) : departmentMeta(department, year);
};

router.get(
  "/page/:section(products|suggestions|questions|booklists|courses|jobs|book-requests|exams)/:slug/:code?",
  catchAsync(async (req, res) => {
    const slug = String(req.params.slug).toLowerCase().slice(0, 200);
    const shell = await getShell();
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    dropApiHeaders(res);
    let meta: PageMeta | null;
    try {
      meta = await findMeta(req.params.section, slug, String(req.params.code ?? "").slice(0, 20), Number(req.query.year));
    } catch {
      // The page itself still has to open when the database does not answer.
      res.setHeader("Cache-Control", "no-store");
      res.send(shell);
      return;
    }
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=86400");
    if (!meta) {
      // The app shows its own "not found" page.
      res.status(404).send(shell.replace(/<meta\s+name="robots"[^>]*>/, '<meta name="robots" content="noindex, follow" />'));
      return;
    }
    res.send(withMeta(shell, meta));
  })
);

export const seoRoutes = router;
