import { Link, Navigate, useParams } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useGetCurriculumQuery } from "../../redux/features/hub/hubApi";
import { bnNumber, programLabel, yearLabel } from "../../i18n/labels";
import { backLink, focus, pageTitle, sectionTitle, textLink } from "../../components/ui/page";
import { whatsappLink } from "../../components/WhatsAppButton";
import { useHasQuestions } from "../../redux/features/content/contentApi";
import { primary, secondary } from "../jobs/JobCard";
import { examDate, examDay, FOURTH_YEAR_EXAM, isViva, untilExam } from "./examDates";
import { SITE_URL, usePageMeta } from "../../utils/usePageMeta";

// One course (e.g. /courses/nu-honours-bba-accounting/242501): what it is,
// when it was last examined, and where to find its past questions,
// suggestions and second-hand books on the site.

// Book and question searches work best on the subject name alone.
const searchTerm = (title: string) => title.replace(/\s*\((In English|Theory|Practical)\)\s*$/i, "").replace(/\s*…$/, "");

const CourseDetail = () => {
  const { slug = "", code = "" } = useParams();
  const { data, isLoading, isError } = useGetCurriculumQuery(slug);
  const dept = data?.data;
  const year = dept?.years.find((y) => y.courses.some((c) => c.code === code || c.formerCode === code));
  const course = year?.courses.find((c) => c.code === code) ?? year?.courses.find((c) => c.formerCode === code);
  const name = dept ? dept.departmentBn || dept.department : "";
  const date = examDate(year, course);
  const questions = useHasQuestions();

  usePageMeta(
    dept && course && year
      ? `${course.code} ${course.title} – ${name} ${yearLabel(year.year)}, জাতীয় বিশ্ববিদ্যালয়`
      : undefined,
    dept && course && year
      ? `জাতীয় বিশ্ববিদ্যালয় ${programLabel(dept.program)} ${name} ${yearLabel(year.year)}, কোর্স কোড ${course.code}: ${course.title}। বিগত বছরের প্রশ্ন, সাজেশন, পরীক্ষার তারিখ আর কম দামে পুরনো বই।`
      : undefined,
    undefined,
    {
      jsonLd:
        dept && course
          ? {
              "@context": "https://schema.org",
              "@type": "Course",
              name: course.title,
              courseCode: course.code,
              url: `${SITE_URL}/courses/${dept.slug}/${course.code}`,
              provider: { "@type": "CollegeOrUniversity", name: "National University, Bangladesh", sameAs: "https://www.nu.ac.bd" },
            }
          : null,
    }
  );

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14" aria-busy="true">
        <div className="h-10 w-3/4 rounded bg-stone-200" />
        <div className="mt-8 h-56 rounded-2xl bg-stone-200" />
      </div>
    );
  }

  // NU renumbered the course: send the old address to the new one.
  if (dept && course?.code && course.code !== code) return <Navigate to={`/courses/${dept.slug}/${course.code}`} replace />;

  if (isError || !dept || !course || !year) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className={sectionTitle}>এই কোর্সটা নেই</h1>
        <Link to={dept ? `/courses/${dept.slug}` : "/courses"} className={`${primary} mt-6 px-5`}>
          {dept ? `${name}-এর সব কোর্স` : "সব ডিপার্টমেন্ট দেখো"}
        </Link>
      </div>
    );
  }

  const q = encodeURIComponent(searchTerm(course.title));
  const others = year.courses.filter((c) => c.code !== course.code && !isViva(c.title));
  const shareText = `আমার কাছে ${name} ${yearLabel(year.year)}, কোর্স ${course.code} (${course.title})-এর আগের বছরের প্রশ্ন আছে, গ্রন্থবিলাসে দিতে চাই।`;
  const facts = [
    `কোড ${course.code}`,
    course.formerCode && `আগের কোড ${course.formerCode}`,
    course.marks != null && `${bnNumber(course.marks)} নম্বর`,
    course.credits != null && `${bnNumber(course.credits)} ক্রেডিট`,
    year.session && `${bnNumber(year.session)} সেশনের সিলেবাস`,
  ].filter(Boolean);
  const links = [
    questions && { to: `/questions?search=${q}`, name: "আগের বছরের প্রশ্ন", text: "এই কোর্সের আগের প্রশ্ন" },
    { to: `/suggestions?search=${q}`, name: "সাজেশন", text: "থাকলে এখানেই পাবে, না থাকলে চাইতে পারবে" },
    { to: `/books?search=${q}`, name: "এই কোর্সের বই", text: "সিনিয়রদের পুরনো বই, কম দামে" },
  ].filter((l): l is { to: string; name: string; text: string } => !!l);

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="mx-auto max-w-3xl px-4 pb-20 pt-3 sm:px-6 sm:pt-6">
        <Link to={`/courses/${dept.slug}?year=${year.year}`} className={backLink}>
          <ChevronLeft size={18} aria-hidden="true" /> {name} {yearLabel(year.year)}
        </Link>
        <h1 className={`${pageTitle} mt-1`}>{course.title}</h1>
        <p className="mt-2 flex flex-wrap gap-x-4 text-lg text-stone-600">
          {facts.map((f) => (
            <span key={String(f)}>{f}</span>
          ))}
        </p>

        {date && (
          <section aria-label="পরীক্ষার ডেট" className="mt-6 rounded-2xl border border-stone-200 bg-white p-4 sm:p-6">
            <p className="text-base text-stone-600">পরীক্ষা</p>
            <p className="font-display text-3xl font-bold leading-snug text-stone-900">
              {examDay(date)} <span className="text-red-700">({untilExam(date)})</span>
            </p>
            <p className="mt-1 text-base leading-relaxed text-stone-600">
              দুপুর ১টায়, {FOURTH_YEAR_EXAM.label}। ডেট বদলাতে পারে, তাই{" "}
              <a href="https://www.nu.ac.bd/examination-notice.php" target="_blank" rel="noopener noreferrer" className="font-semibold text-stone-900 underline decoration-amber-500 decoration-2 underline-offset-4">
                NU-এর পরীক্ষার নোটিশে
              </a>{" "}
              চোখ রেখো।
            </p>
            <a href={FOURTH_YEAR_EXAM.notice} target="_blank" rel="noopener noreferrer" className={textLink}>
              পুরো রুটিন দেখো (PDF)
            </a>
          </section>
        )}

        {!isViva(course.title) && (
          <ul className="mt-6">
            {links.map((l) => (
              <li key={l.to} className="border-t border-stone-200 first:border-t-0">
                <Link to={l.to} className={`group flex min-h-[4.5rem] items-center gap-3 rounded py-2 ${focus}`}>
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-semibold leading-snug text-stone-900 group-hover:underline">{l.name}</span>
                    <span className="block text-base leading-snug text-stone-600">{l.text}</span>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" className="flex-shrink-0 text-stone-500" />
                </Link>
              </li>
            ))}
          </ul>
        )}

        <section className="mt-6 border-t border-stone-200 pt-8">
          <h2 className={sectionTitle}>এই কোর্সের আগের প্রশ্ন আছে তোমার কাছে?</h2>
          <p className="mt-2 text-lg leading-relaxed text-stone-600">ছবি তুলে WhatsApp-এ পাঠাও। আমরা টাইপ করে সবার জন্য এখানে দিয়ে দেব।</p>
          <a href={whatsappLink(shareText)} target="_blank" rel="noopener noreferrer" className={`${secondary} mt-4 px-5`}>
            WhatsApp-এ পাঠাও
          </a>
        </section>

        {others.length > 0 && (
          <section className="mt-10 border-t border-stone-200 pt-8" aria-labelledby="other-courses">
            <h2 id="other-courses" className={sectionTitle}>
              {yearLabel(year.year)}ের বাকি কোর্স
            </h2>
            <ul className="mt-2">
              {others.map((c) => (
                <li key={`${c.code}-${c.title}`} className="border-t border-stone-200 first:border-t-0">
                  <Link to={c.code ? `/courses/${dept.slug}/${c.code}` : `/courses/${dept.slug}?year=${year.year}`} className={`group block rounded py-3 ${focus}`}>
                    <span className="block break-words text-lg font-semibold leading-snug text-stone-900 group-hover:underline">{c.title}</span>
                    {c.code && <span className="text-base text-stone-600">কোড {c.code}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="mt-8 text-base leading-relaxed text-stone-600">সব তথ্য NU-এর সিলেবাস আর রুটিন থেকে নেওয়া। পরীক্ষার আগে অফিসিয়াল নোটিশের সাথে মিলিয়ে নিও।</p>
      </div>
    </div>
  );
};

export default CourseDetail;
