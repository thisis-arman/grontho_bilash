import type { TNotice } from "../notice/notice.model";
import type { TLevel, TStudyBoard } from "./board.model";

// Is a published notice meant for this student? It reads the title, and lets a
// notice through only when the title names the student's own exam: a missed
// notice is still on the notices page, but a wrong one costs their trust.

const rx = (words: string) => new RegExp(words.normalize("NFC"), "i");

const LEVEL: Record<Exclude<TLevel, "done">, RegExp> = {
  ssc: rx("এসএসসি|এস\\.এস\\.সি|\\bSSC\\b|নবম|দশম শ্রেণি|৯ম শ্রেণি|১০ম শ্রেণি"),
  hsc: rx("এইচএসসি|এইচ\\.এস\\.সি|\\bHSC\\b|একাদশ|দ্বাদশ"),
  madrasa: rx("দাখিল|আলিম|ফাজিল|কামিল"),
  diploma: rx("ডিপ্লোমা ইন|পলিটেকনিক"),
  honours: rx("অনার্স|স্নাতক ?\\(সম্মান\\)"),
  degree: rx("ডিগ্রি|ডিগ্রী|স্নাতক ?\\(পাস\\)"),
  masters: rx("মাস্টার্স|স্নাতকোত্তর"),
};

// NU's professional courses and separate degrees run on their own timetable.
const PROFESSIONAL = rx("সেমিস্টার|প্রফেশনাল|মাস্টার্স অব|এমবিএ|বি\\.? ?এড|এম\\.? ?এড|পিজিডি|পোস্ট গ্র্যাজুয়েট|এমফিল|পিএইচডি|এলএল\\.?বি|\\b(CSE|ECE|THM|AMT|KMT|FDT|MBA)\\b");
const VOCATIONAL = rx("ভোক|বিএমটি");
// Punishments, teachers' work and office matters.
const NOT_NEWS = rx("অসদুপায়|শাস্তি|শৃঙ্খলা|বিদেশ ভ্রমণ|সহকারী শিক্ষক|প্রভাষক|অধ্যক্ষ|অধিভুক্তি");
const CLOSED = rx("ছুটি|অফিস.*বন্ধ");

const YEARS: [number, RegExp][] = [
  [1, rx("(১ম|প্রথম|1st)")],
  [2, rx("(২য়|দ্বিতীয়|2nd)")],
  [3, rx("(৩য়|তৃতীয়|3rd)")],
  [4, rx("(৪র্থ|চতুর্থ|4th)")],
];

type Profile = Pick<TStudyBoard, "level" | "university" | "year" | "board">;
type Title = Pick<TNotice, "title" | "source" | "sourceName">;

export const noticeFits = (profile: Profile, notice: Title) => {
  const { level } = profile;
  if (!level || level === "done") return false;
  const title = notice.title.normalize("NFC");
  if (NOT_NEWS.test(title)) return false;
  const college = level === "honours" || level === "degree" || level === "masters";
  // A student of another university gets nothing from NU's notices.
  if (college && (profile.university !== "nu" || notice.source !== "nu")) return false;
  if (college && CLOSED.test(title)) return true;
  if (!LEVEL[level].test(title)) return false;
  if (college && PROFESSIONAL.test(title)) return false;
  if ((level === "ssc" || level === "hsc") && VOCATIONAL.test(title)) return false;
  if ((level === "ssc" || level === "hsc") && profile.board) {
    const board = notice.sourceName.normalize("NFC").match(rx("^(.+) শিক্ষা বোর্ড$"))?.[1];
    if (board && board !== profile.board.normalize("NFC")) return false;
  }
  if (profile.year && (level === "honours" || level === "degree")) {
    const named = YEARS.filter(([, r]) => r.test(title)).map(([y]) => y);
    // "১ম থেকে ৩য় বর্ষ" names a range.
    const inRange = named.length === 2 && rx("থেকে|হতে").test(title) && profile.year >= named[0] && profile.year <= named[1];
    if (named.length && !named.includes(profile.year) && !inRange) return false;
  }
  return true;
};
