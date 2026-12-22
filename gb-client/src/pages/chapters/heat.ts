import hscIct from "./hsc-ict.json";

// How often each chapter comes in the board papers of one subject. `q` holds
// the chapter of every question in a paper, one digit each; everything the
// page and the share picture say is counted from it.

export type Paper = { year: number; board: string; q: string };
export type Chapter = { no: number; name: string; notIn?: number[] };
export type Subject = {
  checkedAt: string;
  choose: number;
  chapters: Chapter[];
  cq: Paper[];
  mcq: Paper[];
  sources: { name: string; url: string }[];
};

export const HSC_ICT: Subject = hscIct;

export type Level = "first" | "next" | "later" | "few";

// Below this many papers an average says little, so no advice is given.
export const MIN_PAPERS = 5;

export const countIn = (paper: Paper, chapter: number) => [...paper.q].filter((c) => Number(c) === chapter).length;

// Only the papers whose syllabus had the chapter.
export const papersFor = (papers: Paper[], chapter: Chapter) => papers.filter((p) => !chapter.notIn?.includes(p.year));

export const average = (papers: Paper[], chapter: Chapter) => {
  const set = papersFor(papers, chapter);
  return set.length ? set.reduce((sum, p) => sum + countIn(p, chapter.no), 0) / set.length : 0;
};

export const levelOf = (subject: Subject, chapter: Chapter): Level => {
  if (papersFor(subject.cq, chapter).length < MIN_PAPERS) return "few";
  const perPaper = average(subject.cq, chapter);
  return perPaper >= 1.5 ? "first" : perPaper >= 0.5 ? "next" : "later";
};

// The fewest creative questions these chapters gave together in any paper.
export const fewestFrom = (papers: Paper[], chapters: number[]) =>
  Math.min(...papers.map((p) => chapters.reduce((sum, no) => sum + countIn(p, no), 0)));
