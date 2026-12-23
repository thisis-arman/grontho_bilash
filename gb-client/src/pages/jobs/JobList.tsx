import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ExternalLink, Search } from "lucide-react";
import {
  JOB_EDUCATION,
  JOB_SECTORS,
  Notice,
  noticeTypeLabel,
  useGetJobsQuery,
} from "../../redux/features/notice/noticeApi";
import { bnNumber } from "../../i18n/labels";
import { staticMeta, usePageMeta } from "../../utils/usePageMeta";
import { daysLeft, longDate } from "../notices/noticeDates";

// Job circulars from official sites: pick an employer type, then read the
// last date, posts and education before opening the circular itself.

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2";
const chip = (active: boolean) =>
  `min-h-11 whitespace-nowrap rounded-xl border px-4 text-base font-semibold transition-colors ${focus} ${
    active ? "border-stone-900 bg-stone-900 text-white" : "border-stone-200 bg-white text-stone-700 hover:border-stone-400"
  }`;
const select =
  "h-11 w-full min-w-0 cursor-pointer rounded-xl border border-stone-200 bg-white px-3 text-base text-stone-900 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-200";

const sectorLabel = (value?: string | null) => JOB_SECTORS.find((s) => s.value === value)?.bn;

const Deadline = ({ iso }: { iso?: string | null }) => {
  if (!iso) return <span className="text-stone-600">শেষ তারিখ সার্কুলারে দেখো</span>;
  const left = daysLeft(iso);
  const soon = left <= 3;
  return (
    <span className={`font-semibold ${soon ? "text-red-700" : "text-stone-900"}`}>
      শেষ তারিখ {longDate(iso)}
      {left === 0 ? ", আজই" : left > 0 ? `, আর ${bnNumber(left)} দিন` : ", সময় শেষ"}
    </span>
  );
};

const JobRow = ({ job, exams }: { job: Notice; exams: boolean }) => {
  const education = JOB_EDUCATION.filter((e) => job.education?.includes(e.value)).map((e) => e.bn);
  return (
    <li>
      <a href={job.url} target="_blank" rel="noopener noreferrer" className={`group flex items-start gap-4 rounded-lg py-5 ${focus}`}>
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-stone-600">
            {job.sourceName}
            {job.sector && <span className="ml-3 rounded-md bg-stone-100 px-2 py-0.5 font-semibold text-stone-700">{sectorLabel(job.sector)}</span>}
          </span>
          <span className="mt-1 block break-words text-lg font-semibold leading-snug text-stone-900 group-hover:underline">{job.title}</span>
          <span className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {exams ? <span className="font-semibold text-stone-900">{noticeTypeLabel(job.type)}</span> : <Deadline iso={job.deadline} />}
            {!!job.posts && <span className="text-stone-700">{bnNumber(job.posts)}টি পদ</span>}
            {education.length > 0 && <span className="text-stone-700">যোগ্যতা: {education.join(", ")}</span>}
            <span className="text-stone-500">প্রকাশ {longDate(job.noticeDate)}</span>
          </span>
        </span>
        <ExternalLink size={18} aria-hidden="true" className="mt-1 flex-shrink-0 text-stone-400 group-hover:text-stone-900" />
        <span className="sr-only">(অফিসিয়াল সাইটে খুলবে)</span>
      </a>
    </li>
  );
};

const JobList = () => {
  const [params, setParams] = useSearchParams();
  const exams = params.get("view") === "exams";
  const sector = JOB_SECTORS.find((s) => s.value === params.get("sector"))?.value ?? "";
  const education = JOB_EDUCATION.find((e) => e.value === params.get("education"))?.value ?? "";
  const sort = params.get("sort") === "deadline" ? "deadline" : "";
  const q = params.get("q") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [typed, setTyped] = useState(q);

  usePageMeta(...staticMeta("/jobs"));

  const { data, isLoading, isFetching, isError, refetch } = useGetJobsQuery({ view: exams ? "exams" : "", sector, education, sort, q, page });
  const list = data?.data;
  const jobs = list?.data ?? [];
  const totalPages = list?.meta.totalPages ?? 0;
  const levels = JOB_EDUCATION.filter((e) => list?.education.includes(e.value) || e.value === education);

  const go = (next: Record<string, string>) => {
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        p.delete("page");
        for (const [key, value] of Object.entries(next)) {
          if (value) p.set(key, value);
          else p.delete(key);
        }
        return p;
      },
      { replace: !next.page }
    );
    if (next.page) window.scrollTo({ top: 0 });
  };

  // Search as they type, without a request for every letter.
  useEffect(() => {
    if (typed.trim() === q) return;
    const id = setTimeout(() => go({ q: typed.trim() }), 400);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed]);

  const clear = () => {
    setTyped("");
    setParams(exams ? { view: "exams" } : {}, { replace: true });
  };
  const narrowed = !!(sector || education || q);

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-3xl px-4 pb-20 pt-10 sm:px-6 sm:pt-14">
        <h1 className="font-display text-4xl font-bold text-stone-900 sm:text-5xl">চাকরির সার্কুলার</h1>
        <p className="mt-3 text-lg leading-relaxed text-stone-600">
          প্রতিষ্ঠানের অফিসিয়াল সাইট থেকে আনা। চাপ দিলে মূল সার্কুলার খুলবে।
        </p>

        <div className="mt-8 flex gap-6 border-b border-stone-200">
          {[
            { value: "", label: "চালু সার্কুলার" },
            { value: "exams", label: "পরীক্ষা ও ফলাফল" },
          ].map((tab) => {
            const active = exams === (tab.value === "exams");
            return (
              <button
                key={tab.value}
                type="button"
                aria-pressed={active}
                onClick={() => go({ view: tab.value, education: "", sort: "" })}
                className={`-mb-px min-h-11 border-b-2 text-base font-semibold ${focus} ${
                  active ? "border-amber-400 text-stone-900" : "border-transparent text-stone-500 hover:text-stone-900"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="কোন ধরনের প্রতিষ্ঠান">
          <button type="button" aria-pressed={!sector} onClick={() => go({ sector: "" })} className={chip(!sector)}>
            সব{list ? ` (${bnNumber(list.all)})` : ""}
          </button>
          {JOB_SECTORS.map((s) => (
            <button key={s.value} type="button" aria-pressed={sector === s.value} onClick={() => go({ sector: s.value })} className={chip(sector === s.value)}>
              {s.bn}
              {list ? ` (${bnNumber(list.counts[s.value])})` : ""}
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="relative col-span-2">
            <span className="sr-only">পদ বা প্রতিষ্ঠানের নাম দিয়ে খুঁজো</span>
            <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={typed}
              maxLength={80}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="পদ বা প্রতিষ্ঠানের নাম"
              className="h-11 w-full rounded-xl border border-stone-200 bg-white pl-10 pr-3 text-base text-stone-900 placeholder:text-stone-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-200"
            />
          </label>
          {!exams && levels.length > 0 && (
            <label>
              <span className="sr-only">শিক্ষাগত যোগ্যতা</span>
              <select value={education} onChange={(e) => go({ education: e.target.value })} className={select}>
                <option value="">যেকোনো যোগ্যতা</option>
                {levels.map((e) => (
                  <option key={e.value} value={e.value}>
                    {e.bn} পাস
                  </option>
                ))}
              </select>
            </label>
          )}
          {!exams && (
            <label>
              <span className="sr-only">কোন ক্রমে দেখাবে</span>
              <select value={sort} onChange={(e) => go({ sort: e.target.value })} className={select}>
                <option value="">নতুন আগে</option>
                <option value="deadline">শেষ তারিখ আগে</option>
              </select>
            </label>
          )}
        </div>

        <div className={`mt-6 transition-opacity ${isFetching && !isLoading ? "opacity-50" : ""}`} aria-live="polite" aria-busy={isFetching}>
          {isLoading ? (
            <div className="space-y-4">
              {[0, 1, 2, 3].map((n) => (
                <div key={n} className="h-20 animate-pulse rounded-lg bg-stone-100 motion-reduce:animate-none" />
              ))}
            </div>
          ) : isError ? (
            <div>
              <p className="text-lg text-stone-700">সার্কুলারগুলো লোড করা গেল না।</p>
              <button type="button" onClick={refetch} className={`${chip(true)} mt-4`}>
                আবার চেষ্টা করো
              </button>
            </div>
          ) : jobs.length === 0 ? (
            <div>
              <p className="text-lg text-stone-700">
                {sector && !q && !education ? `${sectorLabel(sector)}: এখন কিছু নেই।` : narrowed ? "এমন কিছু পাওয়া গেল না।" : "এখানে এখন কিছু নেই।"}
              </p>
              {narrowed && (
                <button type="button" onClick={clear} className={`${chip(true)} mt-4`}>
                  সব দেখো
                </button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-stone-200 border-t border-stone-200">
              {jobs.map((job) => (
                <JobRow key={job._id} job={job} exams={exams} />
              ))}
            </ul>
          )}
        </div>

        {totalPages > 1 && (
          <nav aria-label="পাতা" className="mt-8 flex items-center justify-between gap-3">
            <button type="button" disabled={page <= 1} onClick={() => go({ page: String(page - 1) })} className={`${chip(false)} disabled:opacity-40`}>
              আগের পাতা
            </button>
            <span className="text-stone-600">
              {bnNumber(page)} / {bnNumber(totalPages)}
            </span>
            <button type="button" disabled={page >= totalPages} onClick={() => go({ page: String(page + 1) })} className={`${chip(false)} disabled:opacity-40`}>
              পরের পাতা
            </button>
          </nav>
        )}

        <p className="mt-12 text-sm leading-relaxed text-stone-600">
          গ্রন্থবিলাস চাকরি দেয় না, আবেদনের টাকাও নেয় না। আবেদনের আগে মূল সার্কুলারে যোগ্যতা, ফি আর শেষ তারিখ মিলিয়ে নিও।
        </p>
      </div>
    </div>
  );
};

export default JobList;
