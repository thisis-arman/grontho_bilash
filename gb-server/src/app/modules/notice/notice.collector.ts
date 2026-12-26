import https from "https";
import tls from "tls";
import { SECTIGO_DV_R36 } from "./notice.ca";
import type { TJobDetails, TJobEducation } from "./notice.model";
import { NoticeSource } from "./notice.sources";

// Reads the public notice list of one official site: titles, dates and links.
// One plain request per site. A site that answers with a bot check is
// reported as an error, never worked around.

export interface CollectedNotice {
  title: string;
  date: Date;
  url: string;
  deadline?: Date | null; // when the site itself gives one
  education?: TJobEducation[];
  details?: TJobDetails;
}

const HEADERS = { "user-agent": "NoticeReader/1.0" };
const TIMEOUT_MS = 20_000;
const agent = new https.Agent({ ca: [...tls.rootCertificates, SECTIGO_DV_R36], keepAlive: false });
const MAX_PER_SOURCE = 40;
const MAX_BYTES = 6_000_000;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, e: string) => {
    if (e[0] !== "#") return ENTITIES[e.toLowerCase()] ?? all;
    const code = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
const text = (html: string) =>
  decode(html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim().slice(0, 600);

const makeDate = (y: string, m: string, d: string) => {
  const date = new Date(Date.UTC(+y, +m - 1, +d));
  return date.getUTCMonth() === +m - 1 && date.getUTCDate() === +d ? date : null;
};

const link = (href: string | undefined, base: string) => {
  if (!href) return base;
  try {
    const url = new URL(decode(href), base);
    return /^https?:$/.test(url.protocol) ? url.href : base;
  } catch {
    return base;
  }
};

// Reads the page, stopping early once `enough` says so (NU's list is ~19 MB,
// newest first, and only the top is needed).
const readPage = (url: string, enough?: (html: string) => boolean, redirects = 0): Promise<string> =>
  new Promise((resolve, reject) => {
    const target = new URL(url);
    if (target.protocol !== "https:") return reject(new Error("The site has no secure address"));
    if (/challenge/i.test(target.pathname)) return reject(new Error("The site asked for a bot check"));
    const req = https.get(target, { agent, headers: HEADERS }, (res) => {
      const status = res.statusCode ?? 0;
      if (status >= 300 && status < 400 && res.headers.location && redirects < 4) {
        res.resume();
        clearTimeout(timer);
        return resolve(readPage(new URL(res.headers.location, target).href, enough, redirects + 1));
      }
      if (status !== 200) {
        res.resume();
        clearTimeout(timer);
        return reject(new Error(`The site answered ${status}`));
      }
      const decoder = new TextDecoder();
      let html = "";
      let bytes = 0;
      const finish = () => {
        clearTimeout(timer);
        resolve(html);
      };
      res.on("data", (chunk: Buffer) => {
        bytes += chunk.length;
        html += decoder.decode(chunk, { stream: true });
        if (bytes > MAX_BYTES || enough?.(html)) {
          finish();
          res.destroy();
        }
      });
      res.on("end", finish);
      res.on("error", reject);
    });
    const timer = setTimeout(() => req.destroy(new Error("The site did not answer in time")), TIMEOUT_MS);
    req.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });

const portalRows = (html: string, source: NoticeSource): CollectedNotice[] => {
  const out: CollectedNotice[] = [];
  for (const [row] of html.matchAll(/<tr[\s\S]*?<\/tr>/gi)) {
    const cells = [...row.matchAll(/<td[\s\S]*?<\/td>/gi)].map(([c]) => text(c));
    const title = cells.find((c) => c.length > 12 && !/^\d{1,2}\/\d/.test(c));
    const d = row.match(/(\d{1,2})\/(\d{1,2})\/(20\d\d)/); // month/day/year
    const date = d && makeDate(d[3], d[1], d[2]);
    if (!title || !date) continue;
    const hrefs = [...row.matchAll(/href=["']([^"']+)["']/gi)].map((m) => m[1]);
    out.push({ title, date, url: link(hrefs.find((h) => /(notices|news)\/|\.pdf|objectstorage/i.test(h)), source.page) });
  }
  return out;
};

// Employers' circulars can sit a page or two down, or under "news". The first
// check of a site looks further back than the later ones.
const readPortal = async (source: NoticeSource, first: boolean) => {
  const out = portalRows(await readPage(source.page), source);
  if (!source.jobsOnly || !out.length) return out;
  for (let page = 2; page <= (first ? 5 : 2); page++) {
    const rows = portalRows(await readPage(`${source.page}?page=${page}`), source);
    if (!rows.length) break;
    out.push(...rows);
  }
  const news = await readPage(source.page.replace("/pages/notices", "/pages/news")).catch(() => "");
  return [...out, ...portalRows(news, source)];
};

const readNu = async (source: NoticeSource): Promise<CollectedNotice[]> => {
  const html = await readPage(source.page, (h) => (h.match(/pub_date_\d{8}\.pdf/gi)?.length ?? 0) > MAX_PER_SOURCE * 2);
  const out: CollectedNotice[] = [];
  const seen = new Set<string>();
  const links = /<a\b[^>]*href=["']([^"']*notices\/[^"']*pub_date_(\d\d)(\d\d)(20\d\d)\.pdf)["'][^>]*>([\s\S]*?)<\/a>/gi;
  for (const [, href, d, m, y, inner] of html.matchAll(links)) {
    const title = text(inner);
    const date = makeDate(y, m, d);
    if (title.length < 12 || !date || seen.has(href)) continue;
    seen.add(href);
    out.push({ title, date, url: link(href, source.page) });
    if (out.length >= MAX_PER_SOURCE) break;
  }
  return out;
};

const bn = (n: number) => n.toLocaleString("bn-BD");

// The lowest level a BRAC job asks for. Wording it does not know gives none.
export const bracEducation = (raw: string): TJobEducation[] => {
  // "Master's degree is preferable" is a wish, not a requirement.
  const asked = raw.split(/(?<=[.;])\s+/).filter((part) => !/preferab|preferred|preference|advantage/i.test(part)).join(" ");
  if (/pass graduate|bachelor|b\.?\s?sc|mbbs|\bbba\b|\bllb\b|(?<!post[ -]?)graduat(e|ion)/i.test(asked)) return ["degree"];
  if (/post[ -]?graduat|master|\bmba\b|\bllm\b/i.test(asked)) return ["masters"];
  if (/diploma/i.test(asked)) return ["diploma"];
  if (/h\.?\s?s\.?\s?c\b|higher secondary/i.test(asked)) return ["hsc"];
  if (/\bs\.?\s?s\.?\s?c\b/i.test(asked)) return ["ssc"];
  return [];
};

export const bracExperience = (raw: string) => {
  const years = raw.match(/^\s*(\d{1,2})\s*$/)?.[1] ?? raw.match(/^\s*(?:minimum|at least)\s+(\d{1,2})\s+year/i)?.[1];
  if (years === undefined) return undefined;
  return +years ? `কমপক্ষে ${bn(+years)} বছর` : "লাগবে না";
};

type BracJob = {
  job_title?: string;
  slug?: string;
  published_date?: string;
  application_deadline?: string;
  is_external_job?: boolean;
  education_details?: string | null;
  experience_details?: string | null;
  salary_range?: string | null;
  job_location_details?: string | null;
};
const bracFacts = (job: BracJob): Pick<CollectedNotice, "education" | "details"> => {
  const pay = text(job.salary_range ?? "");
  const asks = text(job.education_details ?? "");
  return {
    education: bracEducation(asks),
    details: {
      positions: [],
      experience: bracExperience(text(job.experience_details ?? "")),
      salary: /^negotiable$/i.test(pay) ? "আলোচনা সাপেক্ষে" : /^\d{4,7}$/.test(pay) ? `${bn(+pay)} টাকা` : pay.slice(0, 120) || undefined,
      educationText: /\bmbbs\b/i.test(asks) ? "এমবিবিএস" : /engg|engineering/i.test(asks) && /b\.?\s?sc/i.test(asks) ? "বিএসসি ইঞ্জিনিয়ারিং" : undefined,
      // BRAC's own words when they say more than the level.
      note: asks.length > 25 ? `যোগ্যতা, ব্র্যাকের ভাষায়: ${asks}` : undefined,
      place: text(job.job_location_details ?? "").slice(0, 150) || undefined,
    },
  };
};

// BRAC's public job list, the one its own careers page shows.
const readBrac = async (source: NoticeSource): Promise<CollectedNotice[]> => {
  const list = JSON.parse(await readPage("https://er-api.brac.net/api/v1/job/public/job-posts/?&offset=0&limit=50")) as {
    results?: BracJob[];
  };
  const day = (value?: string) => {
    const m = value?.match(/^(\d{4})-(\d\d)-(\d\d)/);
    return m ? makeDate(m[1], m[2], m[3]) : null;
  };
  return (list.results ?? []).flatMap((job) => {
    const date = day(job.published_date);
    if (!job.job_title || !job.slug || !date || job.is_external_job === false) return [];
    return [{ title: text(job.job_title), date, url: link(`/jobs/${encodeURIComponent(job.slug)}?bulk=false`, source.page), deadline: day(job.application_deadline), ...bracFacts(job) }];
  });
};

const READERS = { portal: readPortal, nu: readNu, brac: readBrac };

export const readSource = async (source: NoticeSource, first: boolean) => {
  const rows = await READERS[source.reader](source, first);
  if (!rows.length) throw new Error("No notices found. The site's design may have changed.");
  return rows;
};
