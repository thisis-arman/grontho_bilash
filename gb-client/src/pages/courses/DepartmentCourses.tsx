import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ChevronLeft, Download } from "lucide-react";
import { Course, Curriculum, CurriculumYear, useGetCurriculumQuery } from "../../redux/features/hub/hubApi";
import { bnNumber, programLabel, yearLabel } from "../../i18n/labels";
import { backLink, chip, chipRow, container, focus, pageTitle, sectionTitle, textLink } from "../../components/ui/page";
import { primary, secondary } from "../jobs/JobCard";
import { examDate, examDay, FOURTH_YEAR_EXAM, isViva, untilExam } from "./examDates";
import { useHasQuestions } from "../../redux/features/content/contentApi";
import { SITE_URL, usePageMeta } from "../../utils/usePageMeta";

// One department: year tabs, and each year's courses with links to books,
// past questions and suggestions for that course.

const YEARS = [1, 2, 3, 4];

const groupLabel = (group?: string) =>
  (group ?? "")
    .replace(/Group[- ]?([A-Z])/i, "গ্রুপ-$1")
    .replace(/\(\s*Any Two\s*\)/i, "(যেকোনো দুটি)")
    .replace(/\(\s*Any Three\s*\)/i, "(যেকোনো তিনটি)")
    .replace(/\(\s*Any One\s*\)/i, "(যেকোনো একটি)");

const CourseRow = ({ course, slug, date, questions }: { course: Course; slug: string; date?: string; questions: boolean }) => {
  const q = encodeURIComponent(course.title.replace(/\s*\((Theory|Practical)\)$/i, ""));
  const facts = [
    course.code && `কোড ${course.code}`,
    course.formerCode && `আগের কোড ${course.formerCode}`,
    course.credits != null && `${bnNumber(course.credits)} ক্রেডিট`,
    course.marks != null && `${bnNumber(course.marks)} নম্বর`,
  ].filter(Boolean);
  return (
    <li className="border-t border-stone-200 py-4 first:border-t-0 sm:flex sm:items-center sm:gap-6">
      <div className="min-w-0 flex-1">
        {course.code ? (
          <Link to={`/courses/${slug}/${course.code}`} className={`break-words rounded text-lg font-semibold leading-snug text-stone-900 hover:underline ${focus}`}>
            {course.title}
          </Link>
        ) : (
          <p className="break-words text-lg font-semibold leading-snug text-stone-900">{course.title}</p>
        )}
        <p className="mt-0.5 flex flex-wrap gap-x-3 text-base text-stone-600">
          {facts.map((f) => (
            <span key={String(f)}>{f}</span>
          ))}
        </p>
        {date && (
          <p className="mt-0.5 text-base font-semibold text-stone-900">
            পরীক্ষা {examDay(date)} <span className="text-red-700">({untilExam(date)})</span>
          </p>
        )}
      </div>
      {!isViva(course.title) && (
        <p className="flex flex-shrink-0 gap-x-5">
          <Link to={`/books?search=${q}`} className={textLink}>
            বই
          </Link>
          {questions && (
            <Link to={`/questions?search=${q}`} className={textLink}>
              প্রশ্ন
            </Link>
        )}
        <Link to={`/suggestions?search=${q}`} className={textLink}>
          সাজেশন
        </Link>
      </p>
      )}
    </li>
  );
};

// Downloads this year's course list as an English PDF (built in the browser;
// the PDF code loads only when asked for).
const CourseListDownload = ({ dept, year }: { dept: Curriculum; year: CurriculumYear }) => {
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      const { downloadCourseListPdf } = await import("./courseListPdf");
      await downloadCourseListPdf(dept, year);
    } catch {
      toast.error("PDF বানানো গেল না। আবার চেষ্টা করো।");
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      onClick={download}
      disabled={busy}
      className={`${primary} gap-2 px-5 disabled:opacity-60`}
    >
      <Download size={18} aria-hidden="true" className="flex-shrink-0" />
      {busy ? "তৈরি হচ্ছে…" : "কোর্স লিস্ট নামাও (PDF)"}
    </button>
  );
};

const DepartmentCourses = () => {
  const { slug = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const { data, isLoading, isError, error } = useGetCurriculumQuery(slug);
  const dept = data?.data;
  const questions = useHasQuestions();

  const available = dept?.years.map((y) => y.year) ?? [];
  const missing = YEARS.filter((y) => !available.includes(y));
  const requested = Number(params.get("year"));
  const year = available.includes(requested) ? requested : available[0] ?? 1;
  const current = dept?.years.find((y) => y.year === year);
  const name = dept ? dept.departmentBn || dept.department : "";

  usePageMeta(
    dept ? `${name} ${yearLabel(year)} সিলেবাস ও কোর্স – ${programLabel(dept.program)}, জাতীয় বিশ্ববিদ্যালয়` : undefined,
    dept
      ? `জাতীয় বিশ্ববিদ্যালয় ${programLabel(dept.program)} ${name} (${dept.department}) ${yearLabel(year)}: সব কোর্সের কোড, ক্রেডিট ও অফিসিয়াল সিলেবাস। প্রতিটি কোর্সের পুরনো বই, প্রশ্ন ও সাজেশন।`
      : undefined,
    undefined,
    {
      jsonLd:
        dept && current
          ? {
              "@context": "https://schema.org",
              "@type": "ItemList",
              name: `${dept.department} ${year} year courses (${dept.program}, National University)`,
              url: `${SITE_URL}/courses/${dept.slug}?year=${year}`,
              itemListElement: current.courses.map((c, i) => ({
                "@type": "ListItem",
                position: i + 1,
                item: {
                  "@type": "Course",
                  name: c.title,
                  ...(c.code ? { courseCode: c.code } : {}),
                  provider: { "@type": "CollegeOrUniversity", name: "National University, Bangladesh", sameAs: "https://www.nu.ac.bd" },
                },
              })),
            }
          : null,
    }
  );

  if (isLoading) {
    return (
      <div className={`${container} min-h-screen py-14`} aria-busy="true">
        <div className="h-10 w-2/3 rounded bg-stone-200" />
        <div className="mt-8 h-72 rounded-2xl bg-stone-200" />
      </div>
    );
  }

  if (isError || !dept) {
    const notFound = (error as { status?: number })?.status === 404;
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className={sectionTitle}>{notFound ? "এই ডিপার্টমেন্ট নেই" : "লোড হলো না"}</h1>
        <Link to="/courses" className={`${primary} mt-6 px-5`}>
          সব ডিপার্টমেন্ট দেখো
        </Link>
      </div>
    );
  }

  // Core courses first, then each elective group under its own heading.
  const groups: { label: string; courses: Course[] }[] = [];
  for (const c of current?.courses ?? []) {
    const label = c.group ?? "";
    const g = groups.find((x) => x.label === label);
    if (g) g.courses.push(c);
    else groups.push({ label, courses: [c] });
  }
  const dated = (current?.courses ?? []).some((c) => examDate(current, c));
  const totalCredits = (current?.courses ?? []).filter((c) => !c.group).reduce((n, c) => n + (c.credits ?? 0), 0);

  return (
    <div className="min-h-screen bg-stone-50">
      <div className={`${container} pb-20 pt-3 sm:pt-6`}>
        <Link to={`/courses?program=${dept.program}`} className={backLink}>
          <ChevronLeft size={18} aria-hidden="true" /> সব ডিপার্টমেন্ট
        </Link>
        <h1 className={`${pageTitle} mt-1`}>{name}</h1>
        <p className="mt-1 text-lg text-stone-600">
          {dept.departmentBn ? `${dept.department}, ` : ""}
          {programLabel(dept.program)}, {dept.institutionBn || dept.institution}
        </p>

        <div role="group" aria-label="কোন বর্ষ" className={`${chipRow} mt-5`}>
          {available.map((y) => (
            <button key={y} type="button" aria-pressed={y === year} onClick={() => setParams({ year: String(y) }, { replace: true })} className={chip(y === year)}>
              {yearLabel(y)}
            </button>
          ))}
        </div>
        {missing.length > 0 && <p className="mt-2 text-base text-stone-600">{missing.map(yearLabel).join(" আর ")} এখনো দেওয়া হয়নি।</p>}

        {current ? (
          <>
            <p className="mt-5 text-base text-stone-600">
              {bnNumber(current.courses.length)}টা কোর্স
              {totalCredits > 0 && `, মূল কোর্সে ${bnNumber(totalCredits)} ক্রেডিট`}
              {current.session && `। ${bnNumber(current.session)} সেশনের সিলেবাস।`}
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              {current.courses.length > 0 && <CourseListDownload dept={dept} year={current} />}
              {current.syllabusUrl && (
                <a href={current.syllabusUrl} target="_blank" rel="noopener noreferrer" className={`${secondary} px-5`}>
                  অফিসিয়াল সিলেবাস (PDF)
                </a>
              )}
            </div>
            {dated && (
              <p className="mt-4 max-w-3xl text-base leading-relaxed text-stone-600">
                পরীক্ষার ডেট {FOURTH_YEAR_EXAM.label}র রুটিন থেকে। ডেট বদলাতে পারে, তাই{" "}
                <a href={FOURTH_YEAR_EXAM.notice} target="_blank" rel="noopener noreferrer" className="font-semibold text-stone-900 underline decoration-amber-500 decoration-2 underline-offset-4">
                  NU-এর নোটিশটা
                </a>{" "}
                দেখে নিও।
              </p>
            )}

            {groups.map((g) => (
              <section key={g.label || "core"} className="mt-6" aria-label={g.label ? groupLabel(g.label) : "কোর্সসমূহ"}>
                {g.label && <h2 className="text-xl font-bold text-stone-900">ঐচ্ছিক: {groupLabel(g.label)}</h2>}
                <ul className="mt-1">
                  {g.courses.map((c) => (
                    <CourseRow key={`${c.code}-${c.title}`} course={c} slug={dept.slug} date={examDate(current, c)} questions={questions} />
                  ))}
                </ul>
              </section>
            ))}
          </>
        ) : (
          <p className="mt-6 text-lg text-stone-700">
            এই বর্ষের কোর্স এখনো দেওয়া হয়নি।
          </p>
        )}

        <div className="mt-10 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-stone-200 pt-8">
          <p className="min-w-0 text-lg text-stone-700">এই বর্ষের বই পড়ে আছে? জুনিয়রদের কাজে লাগবে।</p>
          <Link to="/user/add-product" className={`${secondary} px-5`}>
            বই বেচে দাও
          </Link>
        </div>
        <p className="mt-6 text-base leading-relaxed text-stone-600">সব তথ্য NU-এর সিলেবাস থেকে নেওয়া। পরীক্ষার আগে অফিসিয়াল সিলেবাসের সাথে মিলিয়ে নিও।</p>
      </div>
    </div>
  );
};

export default DepartmentCourses;
