import type { CurriculumYear } from "../../redux/features/hub/hubApi";
import { daysLeft } from "../notices/noticeDates";
import { bnNumber } from "../../i18n/labels";

// The coming Honours 4th year exam under the 2013-2014 curriculum (the 2025
// exam, NU notice 5611 of 10 December 2026). Each department sits its papers
// in code order, so the paper is identified by the last two digits of its code.
export const FOURTH_YEAR_EXAM = {
  label: "২০২৫ সালের অনার্স ৪র্থ বর্ষ পরীক্ষা",
  notice: "https://www.nu.ac.bd/uploads/notices/notice_5611_pub_date_11122026.PDF",
  first: "2027-01-10",
  last: "2027-02-07",
};
const DATES: Record<string, string> = {
  "01": "2027-01-10",
  "03": "2027-01-13",
  "05": "2027-01-17",
  "07": "2027-01-20",
  "09": "2027-01-25",
  "11": "2027-01-28",
  "13": "2027-02-01",
  "15": "2027-02-04",
  "17": "2027-02-07",
};

export const isViva = (title: string) => /viva/i.test(title);
export const hasExamDates = (year?: Pick<CurriculumYear, "year" | "session">) => year?.year === 4 && year.session === "2013-2014";

export const examDate = (year: CurriculumYear | undefined, course: { code?: string; title: string } | undefined) =>
  hasExamDates(year) && course?.code && !isViva(course.title) ? DATES[course.code.slice(-2)] : undefined;

// "রবিবার, ১০ জানুয়ারি"
export const examDay = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("bn-BD", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export const untilExam = (iso: string) => {
  const left = daysLeft(iso);
  if (left < 0) return "হয়ে গেছে";
  if (left === 0) return "আজ";
  return left === 1 ? "আগামীকাল" : `আর ${bnNumber(left)} দিন`;
};
