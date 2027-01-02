import { describe, expect, it } from "vitest";
import { bnClock, bnMark, bnMinutes, minutesFor, parseQuestions, scoreOf } from "./exam";

const q = (_id: string, subject: string, answer: number | null) => ({ _id, subject, answer });

describe("marks", () => {
  const paper = [q("a", "bangla", 0), q("b", "bangla", 1), q("c", "math", 2), q("d", "math", null), q("e", "math", 3)];
  it("takes marks off for wrong answers and skips questions with no answer", () => {
    const s = scoreOf(paper, { a: 0, b: 2, c: 1, d: 0 }, 0.5);
    expect(s).toMatchObject({ right: 1, wrong: 2, blank: 1, score: 0, outOf: 4, lost: 1, wrongIds: ["b", "c"] });
    expect(s.bySubject).toEqual([
      { subject: "bangla", right: 1, wrong: 1, blank: 0, score: 0.5, outOf: 2 },
      { subject: "math", right: 0, wrong: 1, blank: 1, score: -0.5, outOf: 2 },
    ]);
  });
  it("gives a part paper its share of the time", () => {
    expect(minutesFor({ minutes: 120, total: 200, ready: 200 })).toBe(120);
    expect(minutesFor({ minutes: 60, total: 100, ready: 21 })).toBe(13);
  });
  it("writes numbers in Bangla", () => {
    expect([bnMark(-0.5), bnMark(51.25), bnMark(52)]).toEqual(["−০.৫", "৫১.২৫", "৫২"]);
    expect([bnMinutes(120), bnMinutes(90), bnMinutes(6)]).toEqual(["২ ঘণ্টা", "১ ঘণ্টা ৩০ মিনিট", "৬ মিনিট"]);
    expect([bnClock(65), bnClock(7200)]).toEqual(["০১:০৫", "২:০০:০০"]);
  });
});

describe("pasted questions", () => {
  it("reads numbers, options, answer, explanation and drawing", () => {
    const { questions, problems } = parseQuestions(
      "১. প্রথম প্রশ্ন\n১. একটা লাইন\nক) এক\nখ) দুই\nলম্বা\nউত্তর: খ\nব্যাখ্যা: কারণ\nআরও\n\n12. Second?\nক) A\nখ) B\nগ) C\nউত্তর: নেই\nচিত্র: <svg></svg>",
      "bangla"
    );
    expect(problems).toEqual([]);
    expect(questions).toEqual([
      { no: 1, subject: "bangla", text: "প্রথম প্রশ্ন\n১. একটা লাইন", options: ["এক", "দুই লম্বা"], answer: 1, why: "কারণ\nআরও" },
      { no: 12, subject: "bangla", text: "Second?", options: ["A", "B", "C"], answer: null, why: "", figure: "<svg></svg>" },
    ]);
  });
  it("says what is wrong", () => {
    expect(parseQuestions("hello", "math").problems[0]).toMatch(/Start with/);
    expect(parseQuestions("১. ক?\nক) এক\nগ) দুই\nউত্তর: ঘ", "math").problems).toEqual(["Question 1: option গ is out of order.", "Question 1: the answer is not one of the options."]);
    expect(parseQuestions("১. ক?\nক) এক\nখ) দুই", "math").problems).toEqual(["Question 1: the answer line is missing."]);
  });
});
