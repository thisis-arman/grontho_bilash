import { districtBn } from "../../utils/area";
import { escapeHtml } from "../../utils/mailer";

// Title, description and link preview of the pages that come from the
// database. Facebook, WhatsApp and most AI crawlers do not run JavaScript, so
// these must already be in the HTML. The wording matches what the app sets
// for itself (usePageMeta in gb-client); fixed pages are in
// gb-client/src/seo/pages.json.

export const SITE_URL = "https://www.gronthobilash.com";

export interface PageMeta {
  title: string;
  description: string;
  path: string;
  image: string;
  type: "website" | "article" | "product";
}

const card = (name: string) => `${SITE_URL}/og/${name}.jpg`;

// A 1200 x 630 JPG of a Cloudinary picture: WhatsApp skips large files and
// some apps cannot show WebP. Tall book covers are padded, never cropped.
// Covers on other sites are used as they are. api.gronthobilash.com, used by
// old listings, no longer exists.
export const shareImage = (url: string | undefined, fallback: string, crop: "pad" | "fill" = "pad") => {
  if (!url || !/^https:\/\//.test(url) || url.startsWith("https://api.gronthobilash.com/")) return card(fallback);
  return /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(url)
    ? url.replace("/image/upload/", `/image/upload/c_${crop},w_1200,h_630,${crop === "pad" ? "b_rgb:0c0a09," : ""}f_jpg,q_auto/`)
    : url;
};

const pick = (map: Record<string, string>, value?: string) => (value ? map[value] ?? value : "");
const CONDITIONS: Record<string, string> = { New: "নতুন", "Like New": "প্রায় নতুন", Used: "পুরনো", "Digital Content": "ডিজিটাল" };
const PROGRAMS: Record<string, string> = { BA: "বিএ (অনার্স)", BSS: "বিএসএস (অনার্স)", BSc: "বিএসসি (অনার্স)", BBA: "বিবিএ (অনার্স)" };
const YEARS: Record<number, string> = { 1: "১ম বর্ষ", 2: "২য় বর্ষ", 3: "৩য় বর্ষ", 4: "৪র্থ বর্ষ", 5: "৫ম বর্ষ" };

type Product = {
  title: string;
  slug: string;
  description?: string;
  condition?: string;
  price?: { basePrice?: number };
  images?: string[];
  bookMetadata?: { author?: string };
};
export const productMeta = (p: Product): PageMeta => ({
  title: p.title,
  description: `${p.bookMetadata?.author ? `লেখক: ${p.bookMetadata.author}। ` : ""}${pick(CONDITIONS, p.condition)} · ৳${p.price?.basePrice}। ${p.description ?? ""}`,
  path: `/products/${p.slug}`,
  image: shareImage(p.images?.[0], "books"),
  type: "product",
});

type Job = { _id: unknown; title: string; sourceName: string; posts?: number | null; deadline?: Date | null; details?: { employer?: string; positions?: { name: string }[] } | null };
const bnDay = (d: Date) => d.toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const jobMeta = (j: Job): PageMeta => {
  const names = (j.details?.positions ?? []).map((p) => p.name);
  const employer = j.details?.employer || j.sourceName;
  return {
    title: names.length ? `${employer}: ${j.posts ? `${j.posts.toLocaleString("bn-BD")}টি পদে নিয়োগ` : "নিয়োগ বিজ্ঞপ্তি"}` : `${j.title} – ${employer}`,
    description: `${names.length ? `পদ: ${names.slice(0, 4).join(", ")}। ` : ""}${j.deadline ? `আবেদনের শেষ তারিখ ${bnDay(j.deadline)}। ` : ""}যোগ্যতা, বেতন, আবেদনের নিয়ম আর মূল সার্কুলার দেখো।`,
    path: `/jobs/${j._id}`,
    image: card("jobs"),
    type: "article",
  };
};

type Suggestion = { title: string; slug: string; kind?: string; summary?: string; subject?: string };
export const suggestionMeta = (s: Suggestion): PageMeta => {
  const question = s.kind === "question";
  return {
    title: `${s.title}${question ? " – বিগত সালের প্রশ্ন" : " – সাজেশন"}`,
    description: s.summary || `${s.subject ?? ""} ${question ? "প্রশ্ন" : "সাজেশন"}, ফ্রি PDF ডাউনলোড।`,
    path: `/${question ? "questions" : "suggestions"}/${s.slug}`,
    image: card(question ? "questions" : "suggestions"),
    type: "article",
  };
};

type BookList = { title: string; slug: string; description?: string; institution?: string; program?: string; department?: string; academicYear?: string; books?: unknown[] };
export const bookListMeta = (l: BookList): PageMeta => ({
  title: `${l.title} – বইয়ের তালিকা`,
  description: `${[l.institution, l.program, l.department, l.academicYear].filter(Boolean).join(", ")}: কোন ${(l.books?.length ?? 0).toLocaleString("bn-BD")}টি বই লাগবে তার তালিকা, পুরনো কপির দামসহ। ${l.description ?? ""}`,
  path: `/booklists/${l.slug}`,
  image: card("booklists"),
  type: "website",
});

type Exam = { slug: string; title: string; date: Date; minutes: number; ready: number; total: number };
export const examMeta = (p: Exam): PageMeta => ({
  title: `${p.title} প্রশ্ন ও উত্তর: প্র্যাকটিস আর টেস্ট`,
  description: `${p.title} পরীক্ষার ${p.ready === p.total ? "সব" : `${p.ready.toLocaleString("bn-BD")}টা`} প্রশ্ন, সঠিক উত্তর আর সহজ ব্যাখ্যা। একটা একটা করে প্র্যাকটিস করো, নাহলে টাইমার অন করে টেস্ট দাও। ফ্রি।`,
  path: `/exams/${p.slug}`,
  image: card("exams"),
  type: "website",
});

type BookRequest = { _id: unknown; title: string; author: string; maxPrice: number; people: number; area: { district: string } };
export const bookRequestMeta = (r: BookRequest): PageMeta => ({
  title: `বই চাই: ${r.title}`,
  description: `${r.author ? `${r.author}। ` : ""}${districtBn(r.area.district)}, ৳${r.maxPrice.toLocaleString("bn-BD")} পর্যন্ত, ${r.people.toLocaleString("bn-BD")} জনের লাগবে। বইটা তোমার কাছে থাকলে পোস্ট করো।`,
  path: `/book-requests/${r._id}`,
  image: card("book-requests"),
  type: "website",
});

type Course = { code?: string; formerCode?: string; title: string };
type Department = { slug: string; program: string; department: string; departmentBn?: string; years: { year: number; courses: Course[] }[] };
export const departmentMeta = (d: Department, wantedYear?: number): PageMeta => {
  const name = d.departmentBn || d.department;
  const year = YEARS[(d.years.find((y) => y.year === wantedYear) ?? d.years[0])?.year] ?? "";
  const program = pick(PROGRAMS, d.program);
  return {
    title: `${name} ${year} সিলেবাস ও কোর্স – ${program}, জাতীয় বিশ্ববিদ্যালয়`,
    description: `জাতীয় বিশ্ববিদ্যালয় ${program} ${name} (${d.department}) ${year}: সব কোর্সের কোড, ক্রেডিট ও অফিসিয়াল সিলেবাস। প্রতিটি কোর্সের পুরনো বই, প্রশ্ন ও সাজেশন।`,
    path: `/courses/${d.slug}`,
    image: card("courses"),
    type: "website",
  };
};

export const courseMeta = (d: Department, code: string): PageMeta | null => {
  const all = d.years.flatMap((y) => y.courses.map((course) => ({ course, year: YEARS[y.year] ?? "" })));
  const found = all.find((x) => x.course.code === code) ?? all.find((x) => x.course.formerCode === code);
  if (!found) return null;
  const { course, year } = found;
  const name = d.departmentBn || d.department;
  return {
    title: `${course.code} ${course.title} – ${name} ${year}, জাতীয় বিশ্ববিদ্যালয়`,
    description: `জাতীয় বিশ্ববিদ্যালয় ${pick(PROGRAMS, d.program)} ${name} ${year}, কোর্স কোড ${course.code}: ${course.title}। বিগত বছরের প্রশ্ন, সাজেশন, পরীক্ষার তারিখ আর কম দামে পুরনো বই।`,
    path: `/courses/${d.slug}/${course.code}`,
    image: card("courses"),
    type: "website",
  };
};

// ── Writing it into the page ─────────────────────────────────────────────

const clean = (value: string) => escapeHtml(value.replace(/\s+/g, " ").trim());
// Cuts at a whole word, so a Bangla letter is never split.
const shorten = (value: string, max: number) => {
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ") > max / 2 ? cut.lastIndexOf(" ") : max - 1)}…`;
};

// Replaces a tag that is in the shell. A function replacement: a title with
// "$&" in it must stay as typed.
const setMeta = (html: string, attr: "name" | "property", key: string, value: string) =>
  html.replace(new RegExp(`<meta\\s+${attr}="${key}"[^>]*>`), () => `<meta ${attr}="${key}" content="${clean(value)}" />`);

export const withMeta = (shell: string, meta: PageMeta, siteName = "Grontho Bilash") => {
  const description = shorten(meta.description, 160);
  const url = SITE_URL + encodeURI(meta.path);
  let html = shell.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${clean(`${meta.title} | ${siteName}`)}</title>`);
  html = setMeta(html, "name", "description", description);
  html = setMeta(html, "property", "og:type", meta.type);
  html = setMeta(html, "property", "og:url", url);
  for (const [attr, prefix] of [["property", "og"], ["name", "twitter"]] as const) {
    html = setMeta(html, attr, `${prefix}:title`, meta.title);
    html = setMeta(html, attr, `${prefix}:description`, description);
    html = setMeta(html, attr, `${prefix}:image`, meta.image);
    html = setMeta(html, attr, `${prefix}:image:alt`, meta.title);
  }
  // The shell promises 1200 x 630, which only our own pictures keep.
  if (!meta.image.startsWith(SITE_URL) && !meta.image.includes("w_1200,h_630")) html = html.replace(/<meta\s+property="og:image:(width|height)"[^>]*>\s*/g, "");
  return html.replace("</head>", () => `  <link rel="canonical" href="${clean(url)}" />\n</head>`);
};
