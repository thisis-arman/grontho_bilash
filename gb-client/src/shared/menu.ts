import {
  BellRing,
  BookOpen,
  BookPlus,
  BriefcaseBusiness,
  ClipboardCheck,
  FileQuestion,
  FileText,
  GraduationCap,
  Grid3x3,
  Languages,
  LibraryBig,
  Lightbulb,
  ListChecks,
  Newspaper,
  Presentation,
  Tag,
  type LucideIcon,
} from "lucide-react";
import { TOOL_GROUPS, TOOLS } from "../pages/tools/toolsList";

export interface MenuLink {
  name: string;
  link: string;
  icon: LucideIcon;
  text?: string;
}

export interface MenuGroup {
  title: string;
  links: MenuLink[];
}

export interface MenuSection {
  id: string;
  name: string;
  groups: MenuGroup[];
  // The page that shows everything in the section, if there is one.
  all?: { name: string; link: string };
}

// Shared by the desktop header and the phone menu, so both are always in the
// same order. Keep the top level short: a new page goes inside a section.
export const BOOKS: MenuSection = {
  id: "books",
  name: "বই",
  all: { name: "সব বই দেখো", link: "/books" },
  groups: [
    {
      title: "বই লাগবে",
      links: [
        { name: "পুরনো ও নতুন বই", link: "/books", icon: BookOpen, text: "কম দামে, নিজের জেলা থেকেও" },
        { name: "নোট ও PDF", link: "/books?type=Digital", icon: FileText, text: "মোবাইলেই পড়া যায়" },
        { name: "বই চাই", link: "/book-requests", icon: BookPlus, text: "খুঁজে না পেলে পোস্ট করো" },
      ],
    },
    {
      title: "নিজের বই",
      links: [
        { name: "বই বিক্রি করো", link: "/user/add-product", icon: Tag, text: "পোস্ট করতে টাকা লাগে না" },
        { name: "আমার বুকশেলফ", link: "/bookshelf", icon: LibraryBig, text: "যা যা পড়েছ, সাজিয়ে রাখো" },
      ],
    },
  ],
};

export const STUDY: MenuSection = {
  id: "study",
  name: "পড়াশোনা",
  groups: [
    {
      title: "পরীক্ষার প্রস্তুতি",
      links: [
        { name: "চাকরির প্রশ্ন ব্যাংক", link: "/exams", icon: ClipboardCheck, text: "আগের প্রশ্নে প্র্যাকটিস আর টেস্ট" },
        { name: "পরীক্ষার সাজেশন", link: "/suggestions", icon: Lightbulb, text: "কী কী আগে পড়বে" },
        { name: "HSC ICT: কোন চ্যাপ্টার আগে", link: "/chapters/hsc-ict", icon: Grid3x3, text: "বোর্ডে কোথা থেকে বেশি আসে" },
        { name: "প্রশ্ন ব্যাংক", link: "/questions", icon: FileQuestion, text: "আগের বছরের প্রশ্ন" },
        { name: "IELTS প্রিপারেশন", link: "/blogs?category=IELTS", icon: Languages, text: "কোথা থেকে শুরু করবে" },
      ],
    },
    {
      title: "খোঁজখবর",
      links: [
        { name: "নোটিশ", link: "/notices", icon: BellRing, text: "রুটিন, রেজাল্ট, ফরম ফিলাপ" },
        { name: "সিলেবাস ও কোর্স", link: "/courses", icon: GraduationCap, text: "NU অনার্সে কোন ইয়ারে কী" },
        { name: "কোন বই লাগবে?", link: "/booklists", icon: ListChecks, text: "ক্লাস ধরে বইয়ের লিস্ট" },
        { name: "ব্লগ ও বই রিভিউ", link: "/blogs", icon: Newspaper, text: "পড়াশোনা নিয়ে লেখা" },
      ],
    },
  ],
};

export const JOBS: MenuLink = { name: "চাকরি", link: "/jobs", icon: BriefcaseBusiness };
export const TUITIONS: MenuLink = { name: "টিউশনি", link: "/tuitions", icon: Presentation };

export const TOOLS_MENU: MenuSection = {
  id: "tools",
  name: "টুলস",
  all: { name: "সব টুলস দেখো", link: "/tools" },
  groups: TOOL_GROUPS.map((g) => ({
    title: g.title,
    links: g.paths.flatMap((path) => {
      const tool = TOOLS.find((t) => t.path === path);
      return tool ? [{ name: tool.title, link: tool.path, icon: tool.icon }] : [];
    }),
  })),
};

export const MENU: (MenuSection | MenuLink)[] = [BOOKS, STUDY, JOBS, TUITIONS, TOOLS_MENU];
export const isSection = (item: MenuSection | MenuLink): item is MenuSection => "groups" in item;

// A page belongs to the section that lists it, pages under it included.
export const isUnder = (pathname: string, link: string) => {
  const path = link.split("?")[0];
  return pathname === path || pathname.startsWith(`${path}/`);
};
export const isIn = (pathname: string, item: MenuSection | MenuLink) =>
  isSection(item)
    ? item.groups.some((g) => g.links.some((l) => isUnder(pathname, l.link))) || (!!item.all && isUnder(pathname, item.all.link))
    : isUnder(pathname, item.link);
