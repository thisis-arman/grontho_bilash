import { Calculator, School, CalendarCheck, CalendarClock, GraduationCap, Percent, Target, Timer, type LucideIcon } from "lucide-react";

export interface ToolInfo {
  path: string;
  title: string;
  shortTitle: string;
  desc: string;
  icon: LucideIcon;
}

// Single source for the tools hub, the tools sub-navigation and the navbar
// dropdown. Add a tool here (and its route) and it shows up everywhere.
export const TOOLS: ToolInfo[] = [
  {
    path: "/tools/admission-eligibility",
    title: "কোন ভার্সিটিতে অ্যাপ্লাই করতে পারবে?",
    shortTitle: "ভর্তি",
    desc: "SSC আর HSC-র GPA দাও। কোন ভার্সিটির কোন ইউনিটে পারবে, দেখে নাও।",
    icon: School,
  },
  {
    path: "/tools/cgpa-calculator",
    title: "CGPA ক্যালকুলেটর",
    shortTitle: "CGPA",
    desc: "সেমিস্টার বা ইয়ারের রেজাল্ট দাও, CGPA বের হয়ে যাবে। রিপোর্ট কার্ডও নামাতে পারবে।",
    icon: Calculator,
  },
  {
    path: "/tools/gpa-calculator",
    title: "SSC / HSC GPA ক্যালকুলেটর",
    shortTitle: "GPA",
    desc: "কয়টা A+, কয়টা A পেয়েছ দাও। ফোর্থ সাবজেক্ট ধরে GPA বের হবে।",
    icon: GraduationCap,
  },
  {
    path: "/tools/grade-converter",
    title: "নম্বর থেকে গ্রেড",
    shortTitle: "গ্রেড",
    desc: "কত নম্বরে কোন গ্রেড আর কত পয়েন্ট। বোর্ড আর ভার্সিটি দুটোই আছে।",
    icon: Percent,
  },
  {
    path: "/tools/target-cgpa",
    title: "টার্গেট CGPA",
    shortTitle: "টার্গেট",
    desc: "যে CGPA চাও, সেটা পেতে সামনে কত GPA তুলতে হবে?",
    icon: Target,
  },
  {
    path: "/tools/attendance",
    title: "অ্যাটেনডেন্স ক্যালকুলেটর",
    shortTitle: "অ্যাটেনডেন্স",
    desc: "আর কয়টা ক্লাস মিস দিলেও চলবে? নাকি এখন থেকে টানা করতে হবে?",
    icon: CalendarCheck,
  },
  {
    path: "/tools/age-calculator",
    title: "চাকরির বয়স ক্যালকুলেটর",
    shortTitle: "বয়স",
    desc: "সার্কুলারের তারিখে তোমার বয়স কত হয়? অ্যাপ্লাই করার বয়স আছে তো?",
    icon: CalendarClock,
  },
  {
    path: "/tools/focus-timer",
    title: "ফোকাস টাইমার",
    shortTitle: "টাইমার",
    desc: "২৫ মিনিট পড়ো, ৫ মিনিট ব্রেক নাও। সময় নিজের মতো বদলাতেও পারবে।",
    icon: Timer,
  },
];

// How the list page groups them, by what the student is trying to do.
export const TOOL_GROUPS: { title: string; paths: string[] }[] = [
  { title: "রেজাল্টের হিসাব", paths: ["/tools/cgpa-calculator", "/tools/gpa-calculator", "/tools/target-cgpa", "/tools/grade-converter"] },
  { title: "ভর্তি আর চাকরি", paths: ["/tools/admission-eligibility", "/tools/age-calculator"] },
  { title: "রোজকার পড়া", paths: ["/tools/attendance", "/tools/focus-timer"] },
];
