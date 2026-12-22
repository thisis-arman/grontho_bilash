import { describe, expect, it } from "vitest";
import { average, countIn, fewestFrom, HSC_ICT, levelOf } from "./heat";

const { chapters, cq, mcq } = HSC_ICT;
const level = (no: number) => levelOf(HSC_ICT, chapters[no - 1]);

describe("HSC ICT chapter counts", () => {
  it("has whole papers only", () => {
    expect(cq.map((p) => p.q.length)).toEqual(Array(18).fill(8));
    expect(mcq.map((p) => p.q.length)).toEqual(Array(10).fill(25));
    expect(new Set(cq.map((p) => p.year + p.board)).size).toBe(18);
    expect(new Set(mcq.map((p) => p.year + p.board)).size).toBe(10);
  });

  it("uses only known chapters, and none outside that year's syllabus", () => {
    for (const p of [...cq, ...mcq])
      for (const c of chapters) if (c.notIn?.includes(p.year)) expect(countIn(p, c.no)).toBe(0);
    expect([...cq, ...mcq].every((p) => /^[1-6]+$/.test(p.q))).toBe(true);
  });

  it("matches the totals counted by hand", () => {
    const total = (set: typeof cq, year: number) => chapters.map((c) => set.filter((p) => p.year === year).reduce((s, p) => s + countIn(p, c.no), 0));
    expect(total(cq, 2025)).toEqual([10, 17, 18, 10, 17, 0]);
    expect(total(cq, 2024)).toEqual([9, 15, 17, 8, 15, 0]);
    expect(total(cq, 2026)).toEqual([1, 2, 2, 1, 1, 1]);
    expect(total(mcq, 2025)).toEqual([44, 48, 53, 35, 45, 0]);
    expect(total(mcq, 2026)).toEqual([3, 6, 5, 2, 5, 4]);
  });

  it("gives advice only where there are enough papers", () => {
    expect([1, 2, 3, 4, 5, 6].map(level)).toEqual(["next", "first", "first", "next", "first", "few"]);
    expect(average(cq, chapters[5])).toBe(1);
  });

  it("backs the headline: chapters 2, 3 and 5 always gave enough to answer", () => {
    expect(fewestFrom(cq, [2, 3, 5])).toBeGreaterThanOrEqual(HSC_ICT.choose);
  });
});
