import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronRight, Search, X } from "lucide-react";
import { useGetCurriculaQuery, useGetOfficialLinksQuery, useSearchCoursesQuery } from "../../redux/features/hub/hubApi";
import { bnNumber, programLabel, yearLabel } from "../../i18n/labels";
import { backLink, chip, chipRow, container, focus, inputClass, pageTitle, sectionTitle, textLink } from "../../components/ui/page";
import { primary } from "../jobs/JobCard";
import { daysLeft } from "../notices/noticeDates";
import { examDay, FOURTH_YEAR_EXAM, hasExamDates, untilExam } from "./examDates";
import { staticMeta, usePageMeta } from "../../utils/usePageMeta";

// "সিলেবাস ও কোর্স": every department of the National University Honours
// program, grouped by program, with a search that also finds single courses
// by name or code.

const PROGRAM_ORDER = ["BA", "BSS", "BSc", "BBA"];

// "১ম, ২য় ও ৪র্থ বর্ষ"
const yearsText = (years: { year: number }[]) => {
  const names = years.map((y) => yearLabel(y.year).replace(" বর্ষ", ""));
  return `${names.length > 1 ? `${names.slice(0, -1).join(", ")} ও ${names[names.length - 1]}` : names[0] ?? ""} বর্ষ`;
};

const useDebounced = (value: string, ms = 250) => {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
};

const CourseCatalog = () => {
  const [params, setParams] = useSearchParams();
  const program = params.get("program") ?? "";
  const [query, setQuery] = useState("");
  const debounced = useDebounced(query.trim());

  usePageMeta(...staticMeta("/courses"));

  const { data, isLoading, isError, refetch } = useGetCurriculaQuery();
  const { data: linksData } = useGetOfficialLinksQuery();
  const { data: courseData, isFetching: searchingCourses } = useSearchCoursesQuery(debounced, { skip: debounced.length < 2 });

  const departments = data?.data ?? [];
  const programs = PROGRAM_ORDER.filter((p) => departments.some((d) => d.program === p));
  const q = debounced.toLowerCase();
  const visible = departments.filter(
    (d) =>
      (!program || d.program === program) &&
      (!q || d.department.toLowerCase().includes(q) || (d.departmentBn ?? "").includes(debounced))
  );
  const courseHits = (courseData?.data ?? []).filter((c) => !program || c.program === program);
  const extras = linksData?.data.extras ?? [];

  const examDepartments = daysLeft(FOURTH_YEAR_EXAM.last) >= 0 ? departments.filter((d) => d.years.some(hasExamDates)) : [];
  const started = daysLeft(FOURTH_YEAR_EXAM.first) < 0;

  const groups = (program ? [program] : programs).map((p) => ({ program: p, items: visible.filter((d) => d.program === p) }));

  return (
    <div className="min-h-screen bg-stone-50">
      <div className={`${container} pb-20 pt-8 sm:pt-12`}>
        <h1 className={pageTitle}>সিলেবাস ও কোর্স</h1>
        <p className="mt-2 max-w-2xl text-lg leading-relaxed text-stone-600">NU অনার্সে কোন ইয়ারে কোন কোর্স, কোড আর ক্রেডিট কত। ডিপার্টমেন্ট খুঁজে নাও।</p>

        {examDepartments.length > 0 && !debounced && (
          <section className="mt-6 rounded-2xl border border-stone-200 bg-white p-4 sm:p-6" aria-labelledby="fourth-year">
            <h2 id="fourth-year" className="text-xl font-bold leading-snug text-stone-900">
              {started ? "৪র্থ বর্ষের পরীক্ষা চলছে" : `৪র্থ বর্ষের পরীক্ষা শুরু ${examDay(FOURTH_YEAR_EXAM.first)}, ${untilExam(FOURTH_YEAR_EXAM.first)}`}
            </h2>
            <p className="mt-1 text-base text-stone-600">কোন কোর্সের পরীক্ষা কবে, দেখে নাও:</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {examDepartments.map((d) => (
                <li key={d._id}>
                  <Link to={`/courses/${d.slug}?year=4`} className={chip(false)}>
                    {d.departmentBn || d.department}
                  </Link>
                </li>
              ))}
            </ul>
            <a href={FOURTH_YEAR_EXAM.notice} target="_blank" rel="noopener noreferrer" className={`${textLink} mt-2`}>
              সব ডিপার্টমেন্টের রুটিন (NU-এর PDF)
            </a>
          </section>
        )}

        {/* Search: departments and individual courses */}
        <div className="relative mt-6 max-w-2xl">
          <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-stone-600" />
          <input
            type="text"
            inputMode="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ডিপার্টমেন্ট, কোর্স বা কোড লেখো"
            aria-label="ডিপার্টমেন্ট বা কোর্স খুঁজো"
            className={`${inputClass} pl-11 pr-12`}
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="লেখা মুছে ফেলো" className={`absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-stone-600 hover:text-stone-900 ${focus}`}>
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Program tabs */}
        <nav aria-label="প্রোগ্রাম" className={`${chipRow} mt-3`}>
          <button type="button" aria-pressed={!program} onClick={() => setParams({}, { replace: true })} className={chip(!program)}>
            সব
          </button>
          {programs.map((p) => (
            <button key={p} type="button" aria-pressed={program === p} onClick={() => setParams({ program: p }, { replace: true })} className={chip(program === p)}>
              {programLabel(p)}
            </button>
          ))}
        </nav>

        {/* Matching courses */}
        {debounced.length >= 2 && (courseHits.length > 0 || searchingCourses) && (
          <section className="mt-8" aria-labelledby="course-hits">
            <h2 id="course-hits" className={sectionTitle}>
              কোর্স{courseHits.length > 0 && ` (${bnNumber(courseHits.length)}টা)`}
            </h2>
            <ul className="mt-2 max-w-3xl">
              {courseHits.map((c) => (
                <li key={`${c.slug}-${c.code}-${c.title}`} className="border-t border-stone-200 first:border-t-0">
                  <Link to={c.code ? `/courses/${c.slug}/${c.code}` : `/courses/${c.slug}?year=${c.year}`} className={`group flex items-center gap-3 rounded py-3 ${focus}`}>
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-lg font-semibold leading-snug text-stone-900 group-hover:underline">{c.title}</span>
                      <span className="mt-0.5 flex flex-wrap gap-x-3 text-base text-stone-600">
                        {c.code && <span>{c.code}</span>}
                        <span>{c.departmentBn || c.department}</span>
                        <span>{yearLabel(c.year)}</span>
                      </span>
                    </span>
                    <ChevronRight size={18} className="flex-shrink-0 text-stone-500" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Departments */}
        {isLoading ? (
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="h-16 rounded-xl bg-stone-200" />
            ))}
          </div>
        ) : isError ? (
          <div className="mt-8">
            <p className="text-lg text-stone-700">লোড হলো না। নেট ঠিক আছে তো?</p>
            <button type="button" onClick={() => refetch()} className={`${primary} mt-4 px-5`}>
              আবার চেষ্টা করো
            </button>
          </div>
        ) : departments.length === 0 ? (
          <div className="mt-8 text-lg text-stone-700">এখনো কোনো সিলেবাস দেওয়া হয়নি।</div>
        ) : (
          groups.map(({ program: p, items }) =>
            items.length ? (
              <section key={p} className="mt-10" aria-labelledby={`program-${p}`}>
                <h2 id={`program-${p}`} className={sectionTitle}>
                  {programLabel(p)}
                </h2>
                <ul className="mt-2 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((d) => (
                    <li key={d._id} className="border-t border-stone-200">
                      <Link to={`/courses/${d.slug}`} className={`group flex h-full items-center gap-3 rounded py-3 ${focus}`}>
                        <span className="min-w-0 flex-1">
                          <span className="block break-words text-lg font-semibold leading-snug text-stone-900 group-hover:underline">{d.departmentBn || d.department}</span>
                          <span className="block text-base leading-snug text-stone-600">{d.department}</span>
                          <span className="block text-base leading-snug text-stone-600">{yearsText(d.years)}</span>
                        </span>
                        <ChevronRight size={18} className="flex-shrink-0 text-stone-500" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null
          )
        )}

        {!isLoading && !isError && debounced.length >= 2 && !searchingCourses && !visible.length && !courseHits.length && (
          <div className="mt-8">
            <p className="text-lg text-stone-700">“{debounced}” নামে কিছু পাওয়া গেল না। ইংরেজি নাম বা কোর্স কোড দিয়ে দেখো।</p>
            <button type="button" onClick={() => setQuery("")} className={backLink}>
              সব ডিপার্টমেন্ট দেখো
            </button>
          </div>
        )}

        {departments.length > 0 && (
          <p className="mt-10 max-w-3xl text-base leading-relaxed text-stone-600">
            ২০২৪-২৫ সেশন থেকে অনার্সে নতুন কারিকুলাম চলছে। এখানে ১ম আর ২য় বর্ষের কোর্স সেই কারিকুলামের। কয়েকটা ডিপার্টমেন্টের ৪র্থ বর্ষ আছে, সেটা আগের (২০১৩-১৪) কারিকুলামের। বাকিগুলো পেলে যোগ করে দেব।
          </p>
        )}

        {/* Official downloads */}
        {extras.length > 0 && (
          <section className="mt-12 border-t border-stone-200 pt-8" aria-labelledby="official-links">
            <h2 id="official-links" className={sectionTitle}>
              NU-এর স্যাম্পল প্রশ্ন আর সিলেবাস
            </h2>
            <ul className="mt-2 grid gap-x-10 sm:grid-cols-2">
              {extras.map((x) => (
                <li key={x.url} className="border-t border-stone-200">
                  <a href={x.url} target="_blank" rel="noopener noreferrer" className={`group block rounded py-3 ${focus}`}>
                    <span className="block text-lg font-semibold leading-snug text-stone-900 group-hover:underline">
                      {x.kind === "sample-question" ? `স্যাম্পল প্রশ্ন: ${programLabel(x.program)}` : "আবশ্যিক কোর্সের সিলেবাস"} (PDF)
                    </span>
                    <span className="mt-0.5 block break-words text-base leading-snug text-stone-600">{x.title}</span>
                  </a>
                </li>
              ))}
            </ul>
            <a href={linksData?.data.source} target="_blank" rel="noopener noreferrer" className={`${textLink} mt-3`}>
              nu.ac.bd-তে সব সিলেবাস দেখো
            </a>
          </section>
        )}

        <p className="mt-8 max-w-3xl text-base leading-relaxed text-stone-600">সব তথ্য NU-এর সিলেবাস থেকে নেওয়া। পরীক্ষার আগে অফিসিয়াল সিলেবাসের সাথে মিলিয়ে নিও। ভুল চোখে পড়লে আমাদের বলো।</p>
      </div>
    </div>
  );
};

export default CourseCatalog;
