import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useGetContentHubQuery } from "../../redux/features/content/contentApi";
import { bnNumber, examLevelLabel } from "../../i18n/labels";
import { chip, focus, sectionTitle, textLink } from "../../components/ui/page";
import WhatsAppButton from "../../components/WhatsAppButton";
import { SuggestionCard } from "./SuggestionList";

// Landing view of the question bank: pick an exam, a board/university or a
// year. Only what has papers is shown; while the bank is empty it says so and
// points to the practice that does exist. The list takes over once a search or
// filter is active.

const PRACTICE = [
  { to: "/exams", name: "চাকরির প্রশ্ন ব্যাংক", text: "বিসিএস আর শিক্ষক নিবন্ধনের আগের প্রশ্ন, টেস্টও দিতে পারবে" },
  { to: `/suggestions?level=${encodeURIComponent("Job Exam")}`, name: "বিসিএস প্রিলি প্র্যাকটিস", text: "আমাদের বানানো প্রশ্ন, উত্তর আর ব্যাখ্যাসহ" },
  { to: "/chapters/hsc-ict", name: "HSC ICT: কোন চ্যাপ্টার আগে পড়বে?", text: "বোর্ডে কোথা থেকে বেশি আসে দেখো" },
];

const QuestionHub = () => {
  const { data, isLoading, isError, refetch } = useGetContentHubQuery("question");
  const hub = data?.data;
  const levels = (hub?.levels ?? []).filter((l) => l.count > 0);

  if (isLoading) return <div className="mt-8 h-40 rounded-2xl bg-stone-200" aria-busy="true" />;
  if (isError)
    return (
      <div className="mt-8">
        <p className="text-lg text-stone-700">লোড হলো না। নেট ঠিক আছে তো?</p>
        <button type="button" onClick={() => refetch()} className={textLink}>
          আবার চেষ্টা করো
        </button>
      </div>
    );

  return (
    <div className="mt-8 space-y-10">
      {levels.length > 0 ? (
        <section aria-labelledby="hub-levels">
          <h2 id="hub-levels" className={sectionTitle}>
            কোন পরীক্ষার প্রশ্ন লাগবে?
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {levels.map((l) => (
              <li key={l.name}>
                <Link to={`/questions?level=${encodeURIComponent(l.name)}`} className={chip(false)}>
                  {examLevelLabel(l.name)} ({bnNumber(l.count)})
                </Link>
              </li>
            ))}
          </ul>
          {(hub?.institutions.length ?? 0) > 0 && (
            <ul className="mt-4 flex flex-wrap gap-x-5">
              {hub!.institutions.slice(0, 12).map((i) => (
                <li key={`${i.level}-${i.name}`}>
                  <Link to={`/questions?level=${encodeURIComponent(i.level)}&institution=${encodeURIComponent(i.name)}`} className={textLink}>
                    {examLevelLabel(i.level)}, {i.name} ({bnNumber(i.count)})
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section aria-labelledby="hub-empty">
          <h2 id="hub-empty" className={sectionTitle}>
            আগের বছরের প্রশ্ন এখনো দেওয়া হয়নি
          </h2>
          <p className="mb-4 mt-2 max-w-2xl text-lg leading-relaxed text-stone-600">তোমার কাছে থাকলে ছবি তুলে পাঠাও, সবার কাজে লাগবে। কোনটা লাগবে সেটাও বলতে পারো।</p>
          <WhatsAppButton message="আসসালামু আলাইকুম, আগের বছরের প্রশ্ন নিয়ে কথা বলতে চাই: ">WhatsApp-এ বলো</WhatsAppButton>
        </section>
      )}

      {(hub?.years.length ?? 0) > 0 && (
        <section aria-labelledby="hub-years">
          <h2 id="hub-years" className={sectionTitle}>
            কোন সালের?
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {hub!.years.map((y) => (
              <li key={y.name}>
                <Link to={`/questions?examYear=${encodeURIComponent(y.name)}`} className={chip(false)}>
                  {bnNumber(y.name)} ({bnNumber(y.count)})
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(hub?.recent.length ?? 0) > 0 && (
        <section aria-labelledby="hub-recent">
          <h2 id="hub-recent" className={`${sectionTitle} mb-4`}>
            নতুন দেওয়া প্রশ্ন
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {hub!.recent.map((item) => (
              <SuggestionCard key={item._id} item={{ ...item, kind: "question" }} />
            ))}
          </div>
          <Link to="/questions?all=1" className={`${textLink} mt-3`}>
            সব প্রশ্ন দেখো
          </Link>
        </section>
      )}

      <section aria-labelledby="hub-practice">
        <h2 id="hub-practice" className={sectionTitle}>
          প্র্যাকটিস করতে চাইলে
        </h2>
        <ul className="mt-2 max-w-3xl">
          {PRACTICE.map((p) => (
            <li key={p.to} className="border-t border-stone-200 first:border-t-0">
              <Link to={p.to} className={`group flex min-h-[4.5rem] items-center gap-3 rounded py-2 ${focus}`}>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-semibold leading-snug text-stone-900 group-hover:underline">{p.name}</span>
                  <span className="block text-base leading-snug text-stone-600">{p.text}</span>
                </span>
                <ChevronRight size={18} aria-hidden="true" className="flex-shrink-0 text-stone-500" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};

export default QuestionHub;
