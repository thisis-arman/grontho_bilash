import {
  BellRing,
  BookOpen,
  BookPlus,
  BriefcaseBusiness,
  FileQuestion,
  GraduationCap,
  Grid3x3,
  Languages,
  LibraryBig,
  Lightbulb,
  ListChecks,
  Newspaper,
  Presentation,
  type LucideIcon,
} from "lucide-react";

export interface MenuLink {
  name: string;
  link: string;
  icon: LucideIcon;
}

// Shared by the desktop navbar and the phone tab bar.
export const BOOKS: MenuLink = { name: "বই", link: "/books", icon: BookOpen };
export const WANTED: MenuLink = { name: "বই চাই", link: "/book-requests", icon: BookPlus };
export const TUITIONS: MenuLink = { name: "টিউশনি", link: "/tuitions", icon: Presentation };
export const JOBS: MenuLink = { name: "চাকরির সার্কুলার", link: "/jobs", icon: BriefcaseBusiness };

export const STUDY: MenuLink[] = [
  { name: "নোটিশ", link: "/notices", icon: BellRing },
  { name: "সিলেবাস ও কোর্স", link: "/courses", icon: GraduationCap },
  { name: "কোন বই লাগবে?", link: "/booklists", icon: ListChecks },
  { name: "প্রশ্ন ব্যাংক", link: "/questions", icon: FileQuestion },
  { name: "পরীক্ষার সাজেশন", link: "/suggestions", icon: Lightbulb },
  { name: "HSC ICT: কোন চ্যাপ্টার আগে", link: "/chapters/hsc-ict", icon: Grid3x3 },
  { name: "আমার বুকশেলফ", link: "/bookshelf", icon: LibraryBig },
  { name: "IELTS প্রিপারেশন", link: "/blogs?category=IELTS", icon: Languages },
  { name: "ব্লগ ও বই রিভিউ", link: "/blogs", icon: Newspaper },
];
