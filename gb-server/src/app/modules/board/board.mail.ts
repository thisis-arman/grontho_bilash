import { Types } from "mongoose";
import config from "../../config";
import { emailLayout, escapeHtml, sendMail } from "../../utils/mailer";
import { NoticeModel } from "../notice/notice.model";
import { dhakaToday, openJobs, QUALIFIES } from "../notice/notice.service";
import { User } from "../user/user.model";
import { noticeFits } from "./board.match";
import { BoardModel, TStudyBoard } from "./board.model";
import type { TBoardExam } from "./board.routine";
import { bn, daysUntil, educationOf, examsOf, findDepartments, mailToken, NoticeRow, TDeadline, toDeadline, todayKey } from "./board.service";

// One short email a day at most, with everything a student asked to hear
// about. Run by the timers in vercel.json in the late afternoon.

const DAY = 24 * 60 * 60_000;
const SITE_URL = "https://www.gronthobilash.com";
const MAX_A_DAY = 400; // a Gmail account may send about 500, and orders come first
const AT_ONCE = 5;
const STOP_AFTER_MS = 45_000; // the hosting plan stops a request after a minute

type Row = TStudyBoard & { _id: Types.ObjectId };

// Written out here because Node's own Bangla dates use old spellings.
const WEEKDAYS = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];
const MONTHS = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
const longDay = (day: string) => {
  const d = new Date(`${day}T00:00:00Z`);
  return `${WEEKDAYS[d.getUTCDay()]}, ${bn(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]}`;
};
const inDays = (n: number) => (n <= 0 ? "আজ" : n === 1 ? "কাল" : `${bn(n)} দিন পর`);
const lastDay = (n: number) => (n <= 0 ? "আজই শেষ দিন" : n === 1 ? "কাল শেষ দিন" : `আর ${bn(n)} দিন`);

export interface Digest {
  subject: string;
  text: string;
  html: string;
  keys: string[];
  urgency: number; // lower goes first when there are too many for one day
}

interface News {
  notices: NoticeRow[]; // published in the last few days
  jobs: NoticeRow[]; // new this week, only on Fridays
  saved: Map<string, NoticeRow>;
}

export const buildDigest = (p: Row, name: string, exams: TBoardExam[], news: News): Digest | null => {
  const sent = new Set(p.sent);
  const keys: string[] = [];
  const isNew = (key: string) => !sent.has(key) && !!keys.push(key);

  let tomorrow: TBoardExam[] = [];
  let week: TBoardExam | undefined;
  if (p.alerts.exam) {
    tomorrow = exams.filter((e) => daysUntil(e.date) === 1 && isNew(`exam1:${e.date}:${e.code ?? e.title}`));
    // A week's warning only before a run of exams, not before each paper.
    const next = exams[0];
    const left = next ? daysUntil(next.date) : 0;
    const started = p.sent.some((k) => k.startsWith("exam1:") && Date.parse(todayKey()) - Date.parse(k.slice(6, 16)) < 14 * DAY);
    if (left >= 5 && left <= 7 && !started && isNew(`exam7:${next.date}`)) week = next;
  }
  const due: TDeadline[] = p.alerts.deadline
    ? p.saved
        .map((id) => news.saved.get(String(id)))
        .filter((n): n is NoticeRow => !!n?.deadline)
        .map((n) => toDeadline(n, true))
        .filter((d) => daysUntil(d.date) >= 0 && daysUntil(d.date) <= 2 && isNew(`due:${d.id}`))
        .sort((a, b) => a.date.localeCompare(b.date))
    : [];
  const notices = p.alerts.notices
    ? news.notices.filter((n) => (n.publishedAt ?? 0) > p.noticesSince && noticeFits(p, n)).slice(0, 5).filter((n) => isNew(`notice:${n._id}`))
    : [];
  const education = educationOf(p);
  const jobs =
    p.alerts.jobs && education && news.jobs.length
      ? news.jobs.filter((j) => j.education?.some((e) => QUALIFIES[education].includes(e))).slice(0, 5)
      : [];
  if (jobs.length && !isNew(`jobs:${todayKey()}`)) jobs.length = 0;
  if (!keys.length) return null;

  const lines: string[] = [];
  const html: string[] = [];
  const add = (heading: string, items: { title: string; detail: string; link?: string }[], after = "") => {
    lines.push("", heading, ...items.map((i) => `- ${i.title}${i.detail ? ` (${i.detail})` : ""}${i.link ? ` ${i.link}` : ""}`));
    html.push(
      `<h3 style="margin:24px 0 8px;color:#1c1917;font-size:18px;">${escapeHtml(heading)}</h3>` +
        items
          .map(
            (i) =>
              `<p style="margin:0 0 12px;color:#1c1917;font-size:16px;line-height:1.6;"><b>${i.link ? `<a href="${escapeHtml(i.link)}" style="color:#1c1917;">${escapeHtml(i.title)}</a>` : escapeHtml(i.title)}</b>${i.detail ? `<br><span style="color:#57534e;">${escapeHtml(i.detail)}</span>` : ""}</p>`
          )
          .join("") +
        after
    );
  };
  const full = (link: string) => (link.startsWith("/") ? `${SITE_URL}${link}` : link);

  if (tomorrow.length) {
    const official = tomorrow.some((e) => !e.own);
    add(
      `কাল ${longDay(tomorrow[0].date)}`,
      tomorrow.map((e) => ({ title: e.title, detail: e.own ? "" : "দুপুর ১টায়, প্রবেশপত্রের সাথে মিলিয়ে নাও", link: e.link && full(e.link) })),
      official ? `<p style="margin:0 0 12px;color:#1c1917;font-size:16px;line-height:1.7;">আজ রাতেই গুছিয়ে রাখো: প্রবেশপত্র, রেজিস্ট্রেশন কার্ড আর কলম।</p>` : ""
    );
    if (official) lines.push("আজ রাতেই গুছিয়ে রাখো: প্রবেশপত্র, রেজিস্ট্রেশন কার্ড আর কলম।");
    const next = exams.find((e) => e.date > tomorrow[0].date);
    if (next) add("এর পরের পরীক্ষা", [{ title: next.title, detail: longDay(next.date), link: next.link && full(next.link) }]);
  }
  if (week) add(`পরীক্ষা ${inDays(daysUntil(week.date))}`, [{ title: week.title, detail: longDay(week.date), link: week.link && full(week.link) }]);
  if (due.length) add("সেভ করা আবেদনের শেষ তারিখ", due.map((d) => ({ title: d.title, detail: `${d.detail}, ${longDay(d.date)}, ${lastDay(daysUntil(d.date))}`, link: full(d.link) })));
  if (notices.length) add("নতুন নোটিশ", notices.map((n) => ({ title: n.title, detail: n.sourceName, link: n.url })));
  if (jobs.length) add("এই সপ্তাহের নতুন চাকরি", jobs.map((j) => { const d = toDeadline(j, false); return { title: d.title, detail: `${d.detail}, শেষ তারিখ ${longDay(d.date)}`, link: full(d.link) }; }));

  const subject = tomorrow.length
    ? `কাল তোমার পরীক্ষা: ${tomorrow[0].title}`
    : due.length
      ? `${due[0].title}: আবেদনের ${lastDay(daysUntil(due[0].date))}`
      : week
        ? `তোমার পরীক্ষা ${inDays(daysUntil(week.date))}`
        : notices.length
          ? notices[0].title.slice(0, 110)
          : "এই সপ্তাহের নতুন চাকরি";
  const first = name.trim().split(/\s+/)[0];
  const stop = `${SITE_URL}/email-off?u=${p.user}&t=${mailToken(String(p.user))}`;
  return {
    subject,
    keys,
    urgency: tomorrow.length ? 0 : due.length ? 1 : week ? 2 : notices.length ? 3 : 4,
    text: `হ্যালো ${first},\n${lines.join("\n")}\n\nআমার বোর্ড: ${SITE_URL}/user/dashboard\nএই মেইল আর না চাইলে: ${stop}`,
    html: emailLayout(
      `হ্যালো ${escapeHtml(first)},`,
      `${html.join("")}
       <a href="${SITE_URL}/user/dashboard" style="display:inline-block;margin-top:12px;background:#fbbf24;color:#1c1917;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:12px;">আমার বোর্ড খোলো</a>
       <p style="color:#57534e;margin:24px 0 0;font-size:14px;">আর মেইল চাও না? <a href="${escapeHtml(stop)}" style="color:#57534e;">বন্ধ করো</a></p>`
    ),
  };
};

type Send = typeof sendMail;

// Builds every email first, then sends the urgent ones first. `send` is
// replaced in tests.
export const sendDailyMails = async (send: Send = sendMail) => {
  if (send === sendMail && (!config.email || !config.password)) return { ready: false, due: 0, sent: 0, failed: 0 };
  const began = Date.now();
  const today = todayKey();
  const already = await BoardModel.countDocuments({ lastMailDay: today });
  const people = await BoardModel.find({ emailOn: true, lastMailDay: { $ne: today }, $or: [{ level: { $exists: true } }, { "saved.0": { $exists: true } }, { "ownExams.0": { $exists: true } }] }).lean<Row[]>();
  if (!people.length) return { ready: true, due: 0, sent: 0, failed: 0 };

  const friday = new Date(`${today}T00:00:00Z`).getUTCDay() === 5;
  const [users, depts, notices, jobs, saved] = await Promise.all([
    User.find({ _id: { $in: people.map((p) => p.user) }, isDeleted: false, status: "active" }).select("name email").lean<{ _id: Types.ObjectId; name: string; email: string }[]>(),
    findDepartments([...new Set(people.flatMap((p) => p.department ?? []))]),
    NoticeModel.find({ status: "published", audiences: { $ne: "job" }, type: { $in: ["result", "form", "routine"] }, publishedAt: { $gte: new Date(Date.now() - 3 * DAY) } }).sort({ publishedAt: -1 }).lean<NoticeRow[]>(),
    friday ? NoticeModel.find({ ...openJobs(), deadline: { $gte: dhakaToday() }, publishedAt: { $gte: new Date(Date.now() - 7 * DAY) } }).sort({ deadline: 1 }).lean<NoticeRow[]>() : [],
    NoticeModel.find({ _id: { $in: people.flatMap((p) => p.saved) }, status: "published", deadline: { $gte: dhakaToday(), $lte: new Date(dhakaToday().getTime() + 2 * DAY) } }).lean<NoticeRow[]>(),
  ]);
  const userOf = new Map(users.map((u) => [String(u._id), u]));
  const deptOf = new Map(depts.map((d) => [d.slug, d]));
  const news: News = { notices, jobs, saved: new Map(saved.map((n) => [String(n._id), n])) };

  const queue = people
    .flatMap((p) => {
      const user = userOf.get(String(p.user));
      const digest = user && buildDigest(p, user.name, examsOf(p, deptOf.get(p.department ?? "")), news);
      return user && digest ? [{ p, user, digest }] : [];
    })
    .sort((a, b) => a.digest.urgency - b.digest.urgency);
  const due = queue.length;
  queue.splice(Math.max(0, MAX_A_DAY - already));

  let sent = 0;
  let failed = 0;
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      while (queue.length && Date.now() - began < STOP_AFTER_MS) {
        const { p, user, digest } = queue.shift()!;
        // Marked before sending, so two runs at once cannot both send it.
        const mine = await BoardModel.updateOne(
          { _id: p._id, emailOn: true, lastMailDay: { $ne: today } },
          { $set: { lastMailDay: today }, $push: { sent: { $each: digest.keys, $slice: -200 } } }
        );
        if (!mine.modifiedCount) continue;
        const stop = `${SITE_URL}/api-proxy/board/email-off?u=${p.user}&t=${mailToken(String(p.user))}`;
        const ok = await send({
          to: user.email,
          subject: digest.subject,
          text: digest.text,
          html: digest.html,
          headers: { "List-Unsubscribe": `<${stop}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        });
        if (ok) sent++;
        else {
          failed++;
          // Not sent: the next run may try again.
          await BoardModel.updateOne({ _id: p._id }, { ...(p.lastMailDay ? { $set: { lastMailDay: p.lastMailDay } } : { $unset: { lastMailDay: 1 } }), $pull: { sent: { $in: digest.keys } } });
        }
      }
    })
  );
  return { ready: true, due, sent, failed };
};
