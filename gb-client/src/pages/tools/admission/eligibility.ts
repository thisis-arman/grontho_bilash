import type { AdmissionUnit, GpaRule, HscGroup, HscSubject, SubjectNeed, UnitDepartment } from "../../../redux/features/admission/admissionApi";

// Compares a student's results with a unit's published rules.
//   yes:   every rule in the circular that we can check is met
//   check: GPA is enough, but a subject grade is still missing
//   no:    at least one rule is not met

export const GROUPS: { value: HscGroup; label: string }[] = [
  { value: "science", label: "বিজ্ঞান" },
  { value: "humanities", label: "মানবিক" },
  { value: "business", label: "ব্যবসায় শিক্ষা" },
];

export const SUBJECTS: Record<HscSubject, string> = {
  math: "গণিত",
  physics: "পদার্থবিজ্ঞান",
  chemistry: "রসায়ন",
  biology: "জীববিজ্ঞান",
  english: "ইংরেজি",
  economics: "অর্থনীতি",
  geography: "ভূগোল",
  psychology: "মনোবিজ্ঞান",
};

export const GROUP_SUBJECTS: Record<HscGroup, HscSubject[]> = {
  science: ["math", "physics", "chemistry", "biology", "english"],
  humanities: ["english", "economics", "geography", "psychology", "math"],
  business: ["english", "economics", "math"],
};

export interface Student {
  group: HscGroup;
  ssc: number;
  hsc: number;
  sscYear: number;
  hscYear: number;
  // Grade point per HSC subject. 0: did not take it. Missing: not told yet.
  grades: Partial<Record<HscSubject, number>>;
}

export interface Verdict {
  status: "yes" | "check" | "no";
  reasons: string[];
}

const point = (n: number) => n.toFixed(2);
// 3.4 + 3.1 is 6.5 on paper but not in floating point.
const round = (n: number) => Math.round(n * 100) / 100;

const gpaProblems = (s: Student, min: { minSsc?: number; minHsc?: number; minTotal?: number }) => {
  const out: string[] = [];
  const total = round(s.ssc + s.hsc);
  if (min.minSsc && s.ssc < min.minSsc) out.push(`SSC-তে কমপক্ষে ${point(min.minSsc)} লাগে, তোমার ${point(s.ssc)}`);
  if (min.minHsc && s.hsc < min.minHsc) out.push(`HSC-তে কমপক্ষে ${point(min.minHsc)} লাগে, তোমার ${point(s.hsc)}`);
  if (min.minTotal && total < min.minTotal) out.push(`দুই পরীক্ষা মিলিয়ে ${point(min.minTotal)} লাগে, তোমার ${point(total)}। কম আছে ${point(min.minTotal - total)}`);
  return out;
};

const checkNeeds = (s: Student, needs: SubjectNeed[] = []) => {
  const failed: string[] = [];
  const unknown: string[] = [];
  for (const { anyOf, min } of needs) {
    const grades = anyOf.map((subject) => s.grades[subject]);
    if (grades.some((g) => g !== undefined && g >= min)) continue;
    const text = `HSC-তে ${anyOf.map((x) => SUBJECTS[x]).join(" অথবা ")} বিষয়ে কমপক্ষে ${point(min)} লাগে`;
    (grades.some((g) => g === undefined) ? unknown : failed).push(text);
  }
  return { failed, unknown };
};

const verdict = (failed: string[], unknown: string[]): Verdict =>
  failed.length ? { status: "no", reasons: failed } : unknown.length ? { status: "check", reasons: unknown } : { status: "yes", reasons: [] };

export const ruleFor = (unit: Pick<AdmissionUnit, "rules">, group: HscGroup): GpaRule | undefined => unit.rules.find((r) => r.groups.includes(group));

export const checkUnit = (unit: AdmissionUnit, s: Student): Verdict => {
  const rule = ruleFor(unit, s.group);
  if (!rule) return { status: "no", reasons: [`${GROUPS.find((g) => g.value === s.group)?.label} শাখা থেকে এই ইউনিটে আবেদন করা যায় না`] };
  const failed: string[] = [];
  if (unit.sscYears.length && !unit.sscYears.includes(s.sscYear)) failed.push(`SSC পাসের সাল হতে হবে ${unit.sscYears.join(", ")}`);
  if (unit.hscYears.length && !unit.hscYears.includes(s.hscYear)) failed.push(`HSC পাসের সাল হতে হবে ${unit.hscYears.join(" অথবা ")}`);
  failed.push(...gpaProblems(s, rule));
  const needs = checkNeeds(s, rule.needs);
  return verdict([...failed, ...needs.failed], needs.unknown);
};

export const checkDepartment = (d: UnitDepartment, s: Student): Verdict => {
  if (d.groups?.length && !d.groups.includes(s.group)) {
    return { status: "no", reasons: [`শুধু ${d.groups.map((g) => GROUPS.find((x) => x.value === g)?.label).join(", ")} শাখার জন্য`] };
  }
  const needs = checkNeeds(s, d.needs);
  return verdict([...gpaProblems(s, d), ...needs.failed], needs.unknown);
};
