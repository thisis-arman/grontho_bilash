import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import type { Course, Curriculum, CurriculumYear } from "../../redux/features/hub/hubApi";
import { SITE_URL } from "../../utils/usePageMeta";

// One-page (or more, for long lists) A4 course list for a department's year,
// in English only, built in the browser from the same data as the page.
// Loaded on demand, so jsPDF stays out of the main bundle.

const AMBER = "#f59e0b";
const AMBER_DARK = "#92400e";
const INK = "#1c1917";
const MUTED = "#57534e";
const FAINT = "#a8a29e";
const RULE = "#e7e5e4";
const PANEL = "#fafaf9";

const W = 210;
const M = 14; // page margin, mm
const FOOT = 18; // space kept for the footer

const ORDINAL = ["", "1st", "2nd", "3rd", "4th", "5th"];

// Courses compulsory for every department, under their current and older codes.
const COMPULSORY = new Set(["8211571", "8216651", "8216652", "8221171", "8226601", "8226602", "219901", "219903", "219904"]);

// The 2025 Honours 4th year exam (2013-2014 curriculum), NU notice 5611:
// a paper's date follows the last two digits of its code.
const FOURTH_YEAR_DATES: Record<string, string> = {
  "01": "Sun, 10 Jan 2027",
  "03": "Wed, 13 Jan 2027",
  "05": "Sun, 17 Jan 2027",
  "07": "Wed, 20 Jan 2027",
  "09": "Mon, 25 Jan 2027",
  "11": "Thu, 28 Jan 2027",
  "13": "Mon, 1 Feb 2027",
  "15": "Thu, 4 Feb 2027",
  "17": "Sun, 7 Feb 2027",
  "19": "Tue, 9 Feb 2027",
  "21": "Thu, 11 Feb 2027",
};

// The PDF fonts are Latin only: drop Bangla or Arabic given in brackets, then
// anything else outside Latin-1, so no glyph prints as garbage.
const latin = (text: string) =>
  text
    .replace(/\s*\([^)]*[^\x20-\xFF][^)]*\)/g, "")
    .replace(/[^\x20-\xFF–—…‘’“”•]/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();

const isViva = (c: Course) => /viva/i.test(c.title);

type Kind = "Core" | "Compulsory" | "Allied" | "Viva" | "Optional";
const KIND_STYLE: Record<Kind, [string, string]> = {
  Core: ["#fef3c7", AMBER_DARK],
  Compulsory: ["#e7e5e4", "#44403c"],
  Allied: ["#e0f2fe", "#075985"],
  Optional: ["#e0f2fe", "#075985"],
  Viva: ["#ede9fe", "#5b21b6"],
};

const kindsFor = (courses: Course[]) => {
  // The department's own courses share the code's first five digits most often.
  const prefixes = new Map<string, number>();
  for (const c of courses) {
    if (!c.code || COMPULSORY.has(c.code) || isViva(c)) continue;
    const p = c.code.slice(0, c.code.length - 2);
    prefixes.set(p, (prefixes.get(p) ?? 0) + 1);
  }
  const own = [...prefixes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  return (c: Course): Kind => {
    if (isViva(c)) return "Viva";
    if (c.group) return "Optional";
    if (c.code && COMPULSORY.has(c.code)) return "Compulsory";
    if (own && c.code?.startsWith(own)) return "Core";
    return "Allied";
  };
};

const formatDate = (d: Date) =>
  d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" });

export const courseListFileName = (dept: Curriculum, year: number) =>
  `GB-${latin(dept.department).replace(/[^A-Za-z0-9]+/g, "-")}-${ORDINAL[year] ?? year}-year-course-list.pdf`;

export const downloadCourseListPdf = async (dept: Curriculum, yearData: CurriculumYear) => {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const year = yearData.year;
  const courses = yearData.courses;
  const kind = kindsFor(courses);
  const oldCurriculum = yearData.session === "2013-2014";
  const examDates = oldCurriculum && year === 4;
  const pageUrl = `${SITE_URL}/courses/${dept.slug}?year=${year}`;
  const shortUrl = pageUrl.replace(/^https?:\/\/(www\.)?/, "");
  const dept_ = latin(dept.department);
  const program = latin(dept.programName || dept.program);

  const font = (size: number, style: "normal" | "bold" = "normal", color = INK) => {
    doc.setFont("helvetica", style);
    doc.setFontSize(size);
    doc.setTextColor(color);
  };

  // ── Footer on every page ──
  const footer = () => {
    const y = 297 - 12;
    font(7, "normal", MUTED);
    const source = oldCurriculum
      ? "Source: National University Honours syllabus (session 2013-2014)" + (examDates ? " and exam routine, notice 5611 (10 Dec 2026)." : ".")
      : `Source: National University official syllabus${yearData.publishedAt ? ` (published ${latin(yearData.publishedAt)})` : ""}.`;
    const lines = doc.splitTextToSize(`${source} Check the official syllabus before your exam.`, W - 2 * M - 34);
    doc.setDrawColor(RULE);
    doc.setLineWidth(0.3);
    doc.line(M, y - 4 - (lines.length - 1) * 3.2, W - M, y - 4 - (lines.length - 1) * 3.2);
    font(7, "normal", MUTED);
    doc.text(lines, M, y - (lines.length - 1) * 3.2);
    doc.text(`Generated ${formatDate(new Date())}  ·  ${shortUrl}`, M, y + 4);
    font(7.5, "bold", INK);
    doc.text("gronthobilash.com", W - M, y + 4, { align: "right" });
    font(7.5, "normal", MUTED);
    doc.text("Free for students", W - M, y, { align: "right" });
  };

  // ── Header band ──
  font(17, "bold", INK);
  doc.text("Grontho", M, 16);
  doc.setTextColor(AMBER_DARK);
  doc.text("Bilash", M + doc.getTextWidth("Grontho "), 16);
  font(10, "bold", INK);
  doc.text("Course List", W - M, 13, { align: "right" });
  font(8.5, "normal", MUTED);
  doc.text("National University  ·  Honours", W - M, 17.5, { align: "right" });
  doc.setFillColor(AMBER);
  doc.rect(0, 22, W, 1.8, "F");

  // ── Title block and QR ──
  const qr = await QRCode.toDataURL(pageUrl, { margin: 0, width: 300, color: { dark: INK, light: "#ffffff" } });
  doc.addImage(qr, "PNG", W - M - 24, 29, 24, 24);
  font(6.5, "normal", MUTED);
  doc.text(["Scan for books,", "questions & suggestions"], W - M - 12, 56.5, { align: "center" });

  font(9.5, "bold", AMBER_DARK);
  doc.text(`${program}  ·  National University`, M, 33);
  const titleText = `${dept_}  ·  ${ORDINAL[year] ?? year} Year`;
  let size = 24;
  font(size, "bold", INK);
  while (size > 17 && doc.getTextWidth(titleText) > W - 2 * M - 30) font(--size, "bold", INK);
  const title = doc.splitTextToSize(titleText, W - 2 * M - 30);
  doc.text(title, M, 43);
  let y = 43 + (title.length - 1) * (size * 0.4);
  font(10, "normal", MUTED);
  doc.text(
    yearData.session ? `Syllabus effective from session ${yearData.session}${oldCurriculum ? " (old curriculum, still in use for this year)" : ""}` : "National University Honours syllabus",
    M,
    y + 7
  );
  y = Math.max(y + 14, 62);

  // ── Totals ──
  // With allied or optional courses the department decides what a student
  // takes, so totals would be guesses: count the courses by type instead.
  const count = (k: Kind[]) => courses.filter((c) => k.includes(kind(c))).length;
  const hasChoice = count(["Allied", "Optional"]) > 0;
  const credits = courses.reduce((n, c) => n + (c.credits ?? 0), 0);
  const marks = courses.reduce((n, c) => n + (c.marks ?? 0), 0);
  const stats: [string, string][] = hasChoice
    ? [
        [String(count(["Core"])), "department core courses"],
        [String(count(["Compulsory", "Viva"])), "compulsory for all"],
        [String(count(["Allied", "Optional"])), "allied / optional courses"],
      ]
    : [
        [String(courses.length), `courses${courses.some(isViva) ? " (incl. viva)" : ""}`],
        [String(credits), "total credits"],
        [String(marks), "total marks"],
      ];
  const sw = (W - 2 * M - 8) / 3;
  stats.forEach(([n, label], i) => {
    const x = M + i * (sw + 4);
    doc.setFillColor(PANEL);
    doc.setDrawColor(RULE);
    doc.roundedRect(x, y, sw, 15, 2.5, 2.5, "FD");
    font(15, "bold", INK);
    doc.text(n, x + 5, y + 7.5);
    font(8, "normal", MUTED);
    doc.text(label, x + 5, y + 12);
  });
  y += 22;

  // ── Course table ──
  const cols = examDates
    ? [
        { key: "#", x: M + 1, w: 6 },
        { key: "Code", x: M + 8, w: 18 },
        { key: "Course title", x: M + 28, w: 82 },
        { key: "Exam date", x: M + 112, w: 30 },
        { key: "Credits", x: M + 150, w: 12, center: true },
        { key: "Marks", x: M + 163, w: 12, center: true },
        { key: "Done", x: M + 176, w: 6, center: true },
      ]
    : [
        { key: "#", x: M + 1, w: 6 },
        { key: "Code", x: M + 8, w: 18 },
        { key: "Course title", x: M + 28, w: 88 },
        { key: "Type", x: M + 119, w: 26 },
        { key: "Credits", x: M + 150, w: 12, center: true },
        { key: "Marks", x: M + 163, w: 12, center: true },
        { key: "Done", x: M + 176, w: 6, center: true },
      ];
  const cx = (c: (typeof cols)[number]) => (c.center ? c.x + c.w / 2 : c.x);

  const head = () => {
    font(8, "bold", MUTED);
    for (const c of cols) doc.text(c.key, cx(c), y, { align: c.center ? "center" : "left" });
    y += 2;
    doc.setDrawColor(INK);
    doc.setLineWidth(0.45);
    doc.line(M, y, W - M, y);
    y += 1;
  };
  head();

  courses.forEach((c, i) => {
    const t = latin(c.title) || "(title in the official syllabus)";
    font(9, "bold", INK);
    const lines = doc.splitTextToSize(t, cols[2].w);
    const h = Math.max(courses.length > 14 ? 6.6 : 8, 3.2 + lines.length * 4);
    if (y + h > 297 - FOOT - 2) {
      footer();
      doc.addPage();
      y = 18;
      head();
    }
    if (i % 2 === 1) {
      doc.setFillColor(PANEL);
      doc.rect(M, y, W - 2 * M, h, "F");
    }
    const mid = y + h / 2 + 1.2;
    font(8.5, "normal", FAINT);
    doc.text(String(i + 1), cols[0].x, mid);
    font(9, "bold", AMBER_DARK);
    doc.text(c.code ?? "–", cols[1].x, mid);
    font(9, "bold", INK);
    doc.text(lines, cols[2].x, mid - ((lines.length - 1) * 4) / 2);
    if (examDates) {
      const d = isViva(c) ? "By college" : FOURTH_YEAR_DATES[(c.code ?? "").slice(-2)] ?? "See routine";
      font(8.5, isViva(c) ? "normal" : "bold", isViva(c) ? MUTED : INK);
      doc.text(d, cols[3].x, mid);
    } else {
      const k = kind(c);
      const [bg, fg] = KIND_STYLE[k];
      font(7.5, "bold", fg);
      const tw = doc.getTextWidth(k) + 5;
      doc.setFillColor(bg);
      doc.roundedRect(cols[3].x, mid - 3.6, tw, 5, 2.5, 2.5, "F");
      doc.text(k, cols[3].x + 2.5, mid);
    }
    font(9, "bold", INK);
    doc.text(c.credits != null ? String(c.credits) : "–", cx(cols[4]), mid, { align: "center" });
    doc.text(c.marks != null ? String(c.marks) : "–", cx(cols[5]), mid, { align: "center" });
    doc.setDrawColor(FAINT);
    doc.setLineWidth(0.3);
    doc.roundedRect(cx(cols[6]) - 2, mid - 3.2, 4, 4, 0.8, 0.8, "S");
    doc.setDrawColor(RULE);
    doc.setLineWidth(0.2);
    doc.line(M, y + h, W - M, y + h);
    y += h;
  });

  // Totals row
  y += 0.5;
  doc.setDrawColor(INK);
  doc.setLineWidth(0.45);
  doc.line(M, y, W - M, y);
  if (!hasChoice) {
    font(9, "bold", INK);
    doc.text("Total", cols[2].x, y + 5);
    doc.text(String(credits), cx(cols[4]), y + 5, { align: "center" });
    doc.text(String(marks), cx(cols[5]), y + 5, { align: "center" });
    y += 9;
  } else {
    y += 4;
  }
  if (hasChoice) {
    font(8, "normal", MUTED);
    const note = doc.splitTextToSize(
      "Allied and optional courses: your department decides which of these you take, so totals are not shown. Check with your department before buying books.",
      W - 2 * M
    );
    doc.text(note, M, y + 1);
    y += note.length * 3.6 + 2;
  }

  // ── Two boxes: how marks work / what next ──
  const boxH = 41;
  if (y + boxH + 4 > 297 - FOOT) {
    footer();
    doc.addPage();
    y = 18;
  }
  y += 3;
  const bw1 = 98;
  const bw2 = W - 2 * M - bw1 - 5;
  doc.setDrawColor(RULE);
  doc.setLineWidth(0.3);
  doc.roundedRect(M, y, bw1, boxH, 2.5, 2.5, "S");
  doc.roundedRect(M + bw1 + 5, y, bw2, boxH, 2.5, 2.5, "S");

  if (oldCurriculum) {
    font(10.5, "bold", INK);
    doc.text(examDates ? "Exam routine" : "About this syllabus", M + 5, y + 8);
    font(8.5, "normal", "#44403c");
    doc.text(
      doc.splitTextToSize(
        examDates
          ? "The 2025 Honours 4th year exam starts on 10 January 2027. Every paper starts at 1:00 pm; the duration is printed on the question paper. Practical and viva dates come from your college. NU can change the routine, so check nu.ac.bd during the exams."
          : "This year follows the 2013-2014 Honours syllabus. Check the paper list with your department.",
        bw1 - 10
      ),
      M + 5,
      y + 14
    );
  } else {
    font(10.5, "bold", INK);
    doc.text("How marks are given (per 100-mark course)", M + 5, y + 8);
    const bx = M + 5;
    const bwid = bw1 - 10;
    const parts: [number, string, string, string][] = [
      [80, INK, "#ffffff", "Final exam 80"],
      [10, AMBER, INK, "10"],
      [5, "#fcd34d", INK, "5"],
      [5, "#fde68a", INK, "5"],
    ];
    let px = bx;
    for (const [v, bg, fg, label] of parts) {
      const pw = (bwid * v) / 100;
      doc.setFillColor(bg);
      doc.rect(px, y + 11.5, pw, 6, "F");
      font(7.5, "bold", fg);
      doc.text(label, px + pw / 2, y + 15.6, { align: "center" });
      px += pw;
    }
    font(8.2, "normal", "#44403c");
    doc.text(
      doc.splitTextToSize(
        "Final exam 80 (4 hours, answer 8 of 12 questions, 10 marks each)  ·  In-course 10  ·  Attendance and class participation 5  ·  Quiz, assignment or presentation 5. Practical and lab courses are marked differently; see the official syllabus.",
        bwid
      ),
      bx,
      y + 23
    );
  }

  const nx = M + bw1 + 10;
  font(10.5, "bold", INK);
  doc.text("What to do next", nx, y + 8);
  font(8.5, "normal", "#44403c");
  const steps = [
    "1.  Read each course's chapters in the official syllabus.",
    "2.  Buy seniors' used books for less:",
    "3.  Scan the QR code for questions and suggestions.",
  ];
  doc.text(doc.splitTextToSize(steps[0], bw2 - 10), nx, y + 15);
  doc.text(steps[1], nx, y + 24);
  font(8.5, "bold", AMBER_DARK);
  doc.textWithLink("gronthobilash.com/books", nx + 4.5, y + 28.5, { url: `${SITE_URL}/books` });
  font(8.5, "normal", "#44403c");
  doc.text(doc.splitTextToSize(steps[2], bw2 - 10), nx, y + 34);
  if (yearData.syllabusUrl) doc.link(nx, y + 11, bw2 - 10, 6, { url: yearData.syllabusUrl });

  footer();
  doc.save(courseListFileName(dept, year));
};
