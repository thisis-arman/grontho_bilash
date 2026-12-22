import { NoticeSource } from "./notice.sources";

// Reads the public notice list of one official site: titles, dates and links.
// One plain request per site. A site that answers with a bot check is
// reported as an error, never worked around.

export interface CollectedNotice {
  title: string;
  date: Date;
  url: string;
}

const HEADERS = { "user-agent": "NoticeReader/1.0" };
const TIMEOUT_MS = 25_000;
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
const readPage = async (url: string, enough?: (html: string) => boolean) => {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (/challenge/i.test(new URL(res.url).pathname)) throw new Error("The site asked for a bot check");
  if (!res.ok || !res.body) throw new Error(`The site answered ${res.status}`);
  const decoder = new TextDecoder();
  const reader = res.body.getReader();
  let html = "";
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.length;
    html += decoder.decode(value, { stream: true });
    if (bytes > MAX_BYTES || enough?.(html)) {
      await reader.cancel();
      break;
    }
  }
  return html;
};

const readPortal = async (source: NoticeSource): Promise<CollectedNotice[]> => {
  const html = await readPage(source.page);
  const out: CollectedNotice[] = [];
  for (const [row] of html.matchAll(/<tr[\s\S]*?<\/tr>/gi)) {
    const cells = [...row.matchAll(/<td[\s\S]*?<\/td>/gi)].map(([c]) => text(c));
    const title = cells.find((c) => c.length > 12 && !/^\d{1,2}\/\d/.test(c));
    const d = row.match(/(\d{1,2})\/(\d{1,2})\/(20\d\d)/); // month/day/year
    const date = d && makeDate(d[3], d[1], d[2]);
    if (!title || !date) continue;
    const hrefs = [...row.matchAll(/href=["']([^"']+)["']/gi)].map((m) => m[1]);
    out.push({ title, date, url: link(hrefs.find((h) => /notices\/|\.pdf|objectstorage/i.test(h)), source.page) });
  }
  return out;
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

export const readSource = async (source: NoticeSource) => {
  const rows = await (source.reader === "nu" ? readNu(source) : readPortal(source));
  if (!rows.length) throw new Error("No notices found. The site's design may have changed.");
  return rows;
};
