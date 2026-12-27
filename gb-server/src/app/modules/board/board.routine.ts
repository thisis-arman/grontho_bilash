import type { TCurriculum } from "../curriculum/curriculum.model";

// NU's routine for the 2025 Honours 4th year exam (notice 5611 of 10 December
// 2026). Every department sits its papers in code order, so the last two
// digits of a code give the date. gb-client's examDates.ts holds the same
// dates for the course pages: change both together.
export const ROUTINE = {
  label: "২০২৫ সালের অনার্স ৪র্থ বর্ষ পরীক্ষা",
  notice: "https://www.nu.ac.bd/uploads/notices/notice_5611_pub_date_11122026.PDF",
  time: "দুপুর ১টা",
  level: "honours",
  year: 4,
};

const DATES: [string, string][] = [
  ["01", "2027-01-10"],
  ["03", "2027-01-13"],
  ["05", "2027-01-17"],
  ["07", "2027-01-20"],
  ["09", "2027-01-25"],
  ["11", "2027-01-28"],
  ["13", "2027-02-01"],
  ["15", "2027-02-04"],
  ["17", "2027-02-07"],
  ["19", "2027-02-09"], // Economics only
  ["21", "2027-02-11"], // Economics only
];

// First four digits of the codes, and the last paper. Music has a different
// set of codes for each branch and is left out on purpose.
const DEPARTMENTS: Record<string, [string, string]> = {
  Bangla: ["2410", "17"],
  English: ["2411", "17"],
  Arabic: ["2412", "17"],
  Sanskrit: ["2413", "17"],
  History: ["2415", "17"],
  "Islamic History and Culture": ["2416", "17"],
  Philosophy: ["2417", "17"],
  "Islamic Studies": ["2418", "17"],
  "Library and Information Science": ["2438", "13"],
  "Political Science": ["2419", "17"],
  Sociology: ["2420", "17"],
  "Social Work": ["2421", "17"],
  Economics: ["2422", "21"],
  Marketing: ["2423", "17"],
  "Finance and Banking": ["2424", "17"],
  Accounting: ["2425", "17"],
  Management: ["2426", "17"],
  Physics: ["2427", "15"],
  Chemistry: ["2428", "15"],
  "Biochemistry and Molecular Biology": ["2429", "15"],
  Botany: ["2430", "15"],
  Zoology: ["2431", "15"],
  "Geography and Environment": ["2432", "15"],
  "Soil Science": ["2433", "15"],
  Psychology: ["2434", "15"],
  "Home Economics": ["2435", "15"],
  Statistics: ["2436", "15"],
  Mathematics: ["2437", "17"],
  Anthropology: ["2440", "17"],
  "Environment Science": ["2444", "17"],
};

export interface TBoardExam {
  date: string;
  title: string;
  code?: string;
  link?: string; // course page on the site
  own?: boolean; // typed in by the student
}

export const routineFor = (dept: Pick<TCurriculum, "slug" | "department" | "years">): TBoardExam[] => {
  const entry = DEPARTMENTS[dept.department];
  if (!entry) return [];
  const [prefix, last] = entry;
  const courses = dept.years.find((y) => y.year === 4 && y.session === "2013-2014")?.courses ?? [];
  return DATES.filter(([paper]) => paper <= last).map(([paper, date]) => {
    const code = `${prefix}${paper}`;
    const course = courses.find((c) => c.code === code);
    return {
      date,
      code: code === "241117" ? "241117 / 241119" : code, // English: one of the two
      title: course?.title ?? `পত্র কোড ${code === "241117" ? "241117 / 241119" : code}`,
      ...(course && { link: `/courses/${dept.slug}/${code}` }),
    };
  });
};
