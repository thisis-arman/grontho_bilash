import { BookOpen, BriefcaseBusiness, Calculator, CalendarCheck, CalendarClock, ClipboardCheck, GraduationCap, Grid3x3, Languages, Lightbulb, Presentation, School, Target, type LucideIcon } from "lucide-react";

export interface GroupLink {
  to: string;
  name: string;
  text: string;
  icon: LucideIcon;
}

export interface Group {
  value: string;
  name: string;
  title: string;
  notices: { audience?: string; type?: string };
  links: GroupLink[];
}

const books: GroupLink = { to: "/books?category=Academic", name: "একাডেমিক বই", text: "পুরনো বই কম দামে পাবে", icon: BookOpen };
const gpa: GroupLink = { to: "/tools/gpa-calculator", name: "GPA ক্যালকুলেটর", text: "ফোর্থ সাবজেক্টসহ হিসাব হয়ে যাবে", icon: Calculator };
const eligibility: GroupLink = { to: "/tools/admission-eligibility", name: "কোন ভার্সিটিতে আবেদন করতে পারবে?", text: "GPA দিলেই লিস্ট চলে আসবে", icon: School };
const attendance: GroupLink = { to: "/tools/attendance", name: "অ্যাটেনডেন্স ক্যালকুলেটর", text: "আর কয়টা ক্লাস মিস দিলেও চলবে?", icon: CalendarCheck };
const courses: GroupLink = { to: "/courses", name: "সিলেবাস ও কোর্স", text: "NU অনার্সে কোন ইয়ারে কী পড়তে হবে", icon: GraduationCap };
const ielts: GroupLink = { to: "/blogs?category=IELTS", name: "IELTS প্রিপারেশন", text: "কোথা থেকে শুরু করবে, কী পড়বে", icon: Languages };
const suggestions: GroupLink = { to: "/suggestions", name: "সাজেশন", text: "বিসিএস প্রিলির প্র্যাকটিসও আছে", icon: Lightbulb };
const tuition: GroupLink = { to: "/tuitions", name: "টিউশনি", text: "বাসার কাছে টিউশনি খুঁজে নাও", icon: Presentation };
const ict: GroupLink = { to: "/chapters/hsc-ict", name: "HSC ICT: কোন চ্যাপ্টার আগে পড়বে?", text: "বোর্ডে কোথা থেকে বেশি আসে দেখো", icon: Grid3x3 };

// What each kind of student is shown first on the home page. Only pages with
// something on them: book lists and the question bank are left out while empty.
export const GROUPS: Group[] = [
  { value: "", name: "সব", title: "এখান থেকে শুরু করো", notices: {}, links: [suggestions, courses, books, tuition] },
  { value: "ssc", name: "SSC", title: "SSC-তে যা যা লাগবে", notices: { audience: "ssc" }, links: [gpa, books, attendance, tuition] },
  { value: "hsc", name: "HSC", title: "HSC-তে যা যা লাগবে", notices: { audience: "hsc" }, links: [ict, eligibility, gpa, books] },
  { value: "admission", name: "অ্যাডমিশন", title: "অ্যাডমিশনে যা যা লাগবে", notices: { type: "admission" }, links: [eligibility, gpa, ielts, books] },
  {
    value: "university",
    name: "অনার্স / ভার্সিটি",
    title: "ভার্সিটিতে যা যা লাগবে",
    notices: { audience: "university" },
    links: [
      courses,
      { to: "/tools/cgpa-calculator", name: "CGPA ক্যালকুলেটর", text: "রিপোর্ট কার্ডও ডাউনলোড করতে পারবে", icon: Calculator },
      { to: "/tools/target-cgpa", name: "টার্গেট CGPA প্ল্যানার", text: "টার্গেট ধরতে আর কত তুলতে হবে?", icon: Target },
      attendance,
    ],
  },
  { value: "madrasa", name: "মাদ্রাসা", title: "মাদ্রাসায় যা যা লাগবে", notices: { audience: "madrasa" }, links: [books, attendance, eligibility, tuition] },
  {
    value: "technical",
    name: "কারিগরি",
    title: "কারিগরিতে যা যা লাগবে",
    notices: { audience: "technical" },
    links: [{ to: "/jobs?education=diploma", name: "ডিপ্লোমা পাসে চাকরি", text: "যেটার সময় আগে শেষ, সেটা আগে", icon: BriefcaseBusiness }, books, attendance, tuition],
  },
  {
    value: "job",
    name: "চাকরি",
    title: "চাকরির প্রস্তুতিতে যা যা লাগবে",
    notices: {},
    links: [
      { to: "/exams", name: "চাকরির প্রশ্ন ব্যাংক", text: "আগের প্রশ্নে প্র্যাকটিস করো, টেস্ট দাও", icon: ClipboardCheck },
      { to: "/tools/age-calculator", name: "চাকরির বয়স ক্যালকুলেটর", text: "আবেদনের বয়স আছে কি না দেখে নাও", icon: CalendarClock },
      { to: "/jobs?view=exams", name: "পরীক্ষার ডেট ও রেজাল্ট", text: "নিয়োগ পরীক্ষার নোটিশ", icon: GraduationCap },
      ielts,
    ],
  },
];

// The same choice the notices page remembers, so it is asked only once.
const KEY = "gb-notice-for";

export const readGroup = (): Group => {
  try {
    const saved = localStorage.getItem(KEY);
    return GROUPS.find((g) => g.value === saved) ?? GROUPS[0];
  } catch {
    return GROUPS[0]; // Private mode, or the build's pre-render.
  }
};

export const saveGroup = (group: Group) => {
  try {
    localStorage.setItem(KEY, group.value);
  } catch {
    // Private mode: the choice just isn't remembered.
  }
};
