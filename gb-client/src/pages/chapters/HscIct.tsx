import { useState } from "react";
import { Link } from "react-router-dom";
import { Download, ExternalLink, Share2 } from "lucide-react";
import { toast } from "sonner";
import { bnNumber } from "../../i18n/labels";
import { staticMeta, usePageMeta } from "../../utils/usePageMeta";
import { primaryButton, secondaryButton, segment, segmentGroup } from "../tools/toolStyles";
import { average, countIn, fewestFrom, HSC_ICT, Level, levelOf } from "./heat";

const { chapters, cq, mcq, choose, sources, checkedAt } = HSC_ICT;
const PICTURE = "/heatmaps/hsc-ict.jpg";

const bn = (n: number) => bnNumber(n);
const bnAvg = (n: number) => n.toLocaleString("bn-BD", { maximumFractionDigits: 1 });
const list = (nos: number[]) => nos.map(bn).join(", ").replace(/, ([^,]*)$/, " ও $1");

const GROUPS: { level: Level; title: string; text: string }[] = [
  { level: "first", title: "আগে পড়ো", text: "প্রায় প্রতিটি প্রশ্নপত্রে দুটি করে সৃজনশীল এসেছে।" },
  { level: "next", title: "তারপর পড়ো", text: "সাধারণত একটি করে সৃজনশীল আসে, MCQ-ও আসে।" },
  { level: "later", title: "সময় থাকলে পড়ো", text: "সৃজনশীলে কম এসেছে।" },
  { level: "few", title: "সিলেবাস দেখে নাও", text: "২০২৪ ও ২০২৫-এর সিলেবাসে ছিল না, ২০২৬-এ ফিরেছে। মাত্র একটি প্রশ্নপত্র দেখে কিছু বলা ঠিক হবে না।" },
];

const byLevel = (level: Level) => chapters.filter((c) => levelOf(HSC_ICT, c) === level).sort((a, b) => average(cq, b) - average(cq, a));
const first = byLevel("first").map((c) => c.no).sort();

// Four steps of one colour; the number is always printed too.
const STEPS = ["bg-stone-50 text-stone-500", "bg-amber-100 text-stone-900", "bg-amber-300 text-stone-950", "bg-amber-500 text-stone-950"];
const KINDS = {
  cq: { papers: cq, tab: "সৃজনশীল", each: 8, step: (n: number) => Math.min(n, 3), legend: ["০টি", "১টি", "২টি", "৩টি"] },
  mcq: { papers: mcq, tab: "MCQ", each: 25, step: (n: number) => (n >= 7 ? 3 : n >= 5 ? 2 : n >= 1 ? 1 : 0), legend: ["০টি", "১ থেকে ৪টি", "৫ বা ৬টি", "৭টি বা বেশি"] },
};

const HscIct = () => {
  usePageMeta(...staticMeta("/chapters/hsc-ict"));
  const [kind, setKind] = useState<keyof typeof KINDS>("cq");
  const { papers, each, step, legend } = KINDS[kind];
  const years = [...new Set(papers.map((p) => p.year))];

  const share = async () => {
    const text = `HSC ICT: কোন অধ্যায় থেকে কতটা প্রশ্ন আসে দেখো\n${window.location.origin}/chapters/hsc-ict`;
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        toast.success("লিংক কপি হয়েছে, এখন যেখানে খুশি পেস্ট করো");
      }
    } catch (error) {
      if ((error as Error).name !== "AbortError") toast.error("শেয়ার করা গেল না");
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-3xl px-4 pb-20 pt-10 sm:px-6 sm:pt-14">
        <h1 className="font-display text-4xl font-bold leading-tight text-stone-900 sm:text-5xl">HSC ICT: কোন অধ্যায় আগে পড়বে?</h1>
        <p className="mt-4 text-lg leading-relaxed text-stone-700">
          {bn(cq.length)}টি বোর্ড প্রশ্নপত্রের প্রতিটিতেই অধ্যায় {list(first)} থেকে মোট অন্তত{" "}
          <strong className="text-stone-950">{bn(fewestFrom(cq, first))}টি সৃজনশীল</strong> এসেছে। উত্তর দিতে হয় {bn(choose)}টির।
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={share} className={`${primaryButton} min-h-11`}>
            <Share2 size={17} aria-hidden="true" /> বন্ধুকে পাঠাও
          </button>
          <a href={PICTURE} download="hsc-ict-chapters.jpg" className={`${secondaryButton} min-h-11`}>
            <Download size={17} aria-hidden="true" /> ছবি নামাও
          </a>
        </div>

        {GROUPS.map(({ level, title, text }) => {
          const rows = byLevel(level);
          return rows.length ? (
            <section key={level} className="mt-10">
              <h2 className="font-display text-2xl font-bold text-stone-900">{title}</h2>
              <p className="mt-1 text-base text-stone-600">{text}</p>
              <ul className="mt-3 divide-y divide-stone-200 border-y border-stone-200">
                {rows.map((c) => (
                  <li key={c.no} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3.5">
                    <span className="min-w-0 text-lg font-semibold text-stone-900">
                      {bn(c.no)}. {c.name}
                    </span>
                    <span className="text-base text-stone-600">
                      {level === "few" ? "২০২৬-এ" : "গড়ে"} সৃজনশীল {bnAvg(average(cq, c))}টি, MCQ {bnAvg(average(mcq, c))}টি
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null;
        })}
        <p className="mt-4 text-base leading-relaxed text-stone-700">
          কোনো অধ্যায় একেবারে বাদ দিও না। MCQ-তে সিলেবাসের সব অধ্যায় থেকেই প্রশ্ন আসে।
        </p>

        <h2 className="mt-14 font-display text-2xl font-bold text-stone-900">কোন বোর্ডে কত এসেছে</h2>
        <div className={`${segmentGroup} mt-4 max-w-xs`}>
          {(Object.keys(KINDS) as (keyof typeof KINDS)[]).map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`${segment(kind === k)} min-h-11`}>
              {KINDS[k].tab}
            </button>
          ))}
        </div>
        <p className="mt-3 text-base text-stone-600">
          প্রতি প্রশ্নপত্রে মোট {bn(each)}টি প্রশ্ন। ওপরের সংখ্যাগুলো অধ্যায়ের নম্বর।
        </p>

        <table className="mt-4 w-full table-fixed border-separate border-spacing-1 text-center">
          <caption className="sr-only">প্রতিটি বোর্ডের প্রশ্নপত্রে কোন অধ্যায় থেকে কতটি প্রশ্ন এসেছে</caption>
          <thead>
            <tr>
              <th scope="col" className="w-[27%] text-left text-sm font-semibold text-stone-600">
                বোর্ড
              </th>
              {chapters.map((c) => (
                <th key={c.no} scope="col" title={c.name} className="pb-1 text-base font-bold text-stone-900">
                  <span className="sr-only">অধ্যায় </span>
                  {bn(c.no)}
                </th>
              ))}
            </tr>
          </thead>
          {years.map((year) => (
            <tbody key={year}>
              <tr>
                <th scope="rowgroup" colSpan={7} className="pb-1 pt-4 text-left font-display text-lg font-bold text-stone-900">
                  {year.toLocaleString("bn-BD", { useGrouping: false })}
                </th>
              </tr>
              {papers
                .filter((p) => p.year === year)
                .map((p) => (
                  <tr key={p.board}>
                    <th scope="row" className="pr-1 text-left text-sm font-medium text-stone-700 sm:text-base">
                      {p.board}
                    </th>
                    {chapters.map((c) => {
                      if (c.notIn?.includes(year))
                        return (
                          <td key={c.no} className="h-10 text-sm text-stone-400">
                            <span aria-hidden="true">–</span>
                            <span className="sr-only">সিলেবাসে ছিল না</span>
                          </td>
                        );
                      const n = countIn(p, c.no);
                      return (
                        <td key={c.no} className={`h-10 rounded-md text-base font-bold ${STEPS[step(n)]}`}>
                          {bn(n)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
            </tbody>
          ))}
        </table>
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-stone-700">
          {legend.map((text, i) => (
            <li key={text} className="flex items-center gap-2">
              <span aria-hidden="true" className={`h-5 w-5 rounded border border-stone-200 ${STEPS[i]}`} />
              {text}
            </li>
          ))}
          <li>– মানে সেই বছরের সিলেবাসে ছিল না</li>
        </ul>

        <h2 className="mt-14 font-display text-2xl font-bold text-stone-900">এটা সাজেশন নয়</h2>
        <div className="mt-3 space-y-3 text-base leading-relaxed text-stone-700">
          <p>আগের প্রশ্নপত্র গুনে দেখানো হয়েছে, সামনের পরীক্ষায় একই রকম আসবে এমন নিশ্চয়তা নেই।</p>
          <p>
            ২০২৬-এ ডেটাবেজ ফিরেছে, আর প্রোগ্রামিং থেকে সৃজনশীল এসেছে দুটির বদলে একটি। ২০২৭-এর পরীক্ষার্থীরা আগে নিজের কলেজ বা NCTB থেকে সিলেবাস মিলিয়ে নাও।
          </p>
          <p>
            সৃজনশীল গোনা হয়েছে {bn(cq.length)}টি প্রশ্নপত্র থেকে, MCQ {bn(mcq.length)}টি থেকে। যেগুলোর পুরো প্রশ্ন পাওয়া যায়নি সেগুলো বাদ, যেমন ২০২৪-এর রাজশাহী বোর্ড। কোন প্রশ্ন কোন অধ্যায়ের সেটা আমরা নিজেরা পড়ে ঠিক করেছি, কয়েকটি MCQ দুই অধ্যায়েই পড়তে পারে। ভুল চোখে পড়লে{" "}
            <Link to="/contact" className="font-semibold text-stone-900 underline underline-offset-4">
              আমাদের জানাও
            </Link>
            ।
          </p>
        </div>

        <details className="mt-6">
          <summary className="min-h-11 cursor-pointer py-2 text-base font-semibold text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400">
            প্রশ্নপত্রগুলো কোথা থেকে নেওয়া
          </summary>
          <ul className="space-y-2 pb-2">
            {sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-2 text-base text-stone-700 underline underline-offset-4 hover:text-stone-950">
                  {s.name} <ExternalLink size={15} aria-hidden="true" className="mt-1.5 flex-shrink-0" />
                </a>
              </li>
            ))}
          </ul>
          <p className="text-sm text-stone-600">
            গোনা হয়েছে {new Date(checkedAt).toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" })}
          </p>
        </details>
      </div>
    </div>
  );
};

export default HscIct;
