import { Link, useSearchParams } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { chip, chipRow, container, focus, pageTitle, textLink } from "../../components/ui/page";
import { bnNumber } from "../../i18n/labels";
import { useAppSelector } from "../../redux/hooks";
import { useCurrentToken } from "../../redux/features/auth/authSlice";
import { EXAMS, ListedPaper, subjectBn, useGetExamsQuery, useGetMyExamsQuery } from "../../redux/features/exam/examApi";
import { staticMeta, usePageMeta } from "../../utils/usePageMeta";
import { primary, secondary } from "../tuitions/parts";
import { bnMark, bnMinutes, examDate, readPractice, readTest } from "./exam";

const facts = (p: ListedPaper) =>
  [examDate(p.date), p.ready < p.total ? `${bnNumber(p.total)}টার মধ্যে ${bnNumber(p.ready)}টা প্রশ্ন আছে` : `${bnNumber(p.total)}টা প্রশ্ন`, `পরীক্ষার সময় ${bnMinutes(p.minutes)}`].join(", ");

const Actions = ({ paper }: { paper: ListedPaper }) => {
  const started = Object.keys(readPractice(paper.slug)).length > 0;
  const test = readTest(paper.slug);
  return (
    <div className="mt-4 flex flex-wrap gap-2.5">
      <Link to={`/exams/${paper.slug}`} className={`${primary} flex-1 whitespace-nowrap !px-4 sm:flex-none sm:!px-6`}>{started ? "প্র্যাকটিস চালিয়ে যাও" : "প্র্যাকটিস শুরু করো"}</Link>
      <Link to={`/exams/${paper.slug}/test`} className={`${secondary} flex-1 whitespace-nowrap sm:flex-none`}>{!test ? "টেস্ট দাও" : test.finishedAt ? "টেস্টের রেজাল্ট" : "টেস্টে ফেরো"}</Link>
    </div>
  );
};

const ExamHub = () => {
  usePageMeta(...staticMeta("/exams"));
  const [params, setParams] = useSearchParams();
  const token = useAppSelector(useCurrentToken);
  const { data, isLoading, isError, refetch } = useGetExamsQuery();
  const { data: mine } = useGetMyExamsQuery(undefined, { skip: !token, refetchOnMountOrArgChange: true });
  const papers = data?.data ?? [];
  // An exam gets its button when it has a paper.
  const exams = EXAMS.filter((e) => papers.some((p) => p.exam === e.value));
  const exam = exams.find((e) => e.value === params.get("exam")) ?? exams[0];
  const shown = papers.filter((p) => p.exam === exam?.value);
  const ready = shown.filter((p) => p.ready > 0);
  const [first, ...more] = ready;
  const soon = shown.filter((p) => !p.ready);

  return (
    <div className="bg-white">
      <div className={`${container} pb-20 pt-8 sm:pt-12`}>
        <h1 className={pageTitle}>চাকরির পরীক্ষার প্রশ্ন ব্যাংক</h1>
        <p className="mt-3 max-w-2xl text-lg leading-relaxed text-stone-700">আগের বছরের প্রশ্ন, সাথে উত্তর আর সহজ ব্যাখ্যা। একটা একটা করে প্র্যাকটিস করো, নাহলে টাইমার অন করে পুরো টেস্ট দাও।</p>

        {isLoading && <div className="mt-8 h-56 rounded-2xl bg-stone-200" aria-busy="true" />}
        {isError && (
          <div className="mt-8">
            <p className="text-lg text-stone-800">লোড হলো না। নেট ঠিক আছে তো?</p>
            <button type="button" onClick={() => refetch()} className={textLink}>আবার চেষ্টা করো</button>
          </div>
        )}
        {data && !papers.length && <p className="mt-8 text-lg text-stone-800">প্রশ্ন যোগ করছি, কয়েক দিন পর আবার এসো।</p>}

        {exam && (
          <>
            {!!mine?.data.mistakes && (
              <Link to="/exams/mistakes" className={`mt-6 flex min-h-14 max-w-2xl items-center justify-between gap-3 rounded-xl bg-stone-100 px-4 py-3 text-lg font-semibold text-stone-900 hover:bg-stone-200 ${focus}`}>
                তোমার {bnNumber(mine.data.mistakes)}টা ভুল জমে আছে, আবার করে দেখো
                <ChevronRight size={20} aria-hidden="true" className="flex-shrink-0" />
              </Link>
            )}
            <div className={`${chipRow} mt-6`} role="group" aria-label="কোন পরীক্ষা">
              {exams.map((e) => (
                <button key={e.value} type="button" aria-pressed={e === exam} onClick={() => setParams({ exam: e.value }, { replace: true })} className={chip(e === exam)}>{e.bn}</button>
              ))}
            </div>

            <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
              <div className="min-w-0">
                {first && (
                  <section className="rounded-2xl border border-amber-300 bg-amber-50 p-5 sm:p-7">
                    <h2 className="break-words font-display text-2xl font-bold leading-snug text-stone-900 sm:text-3xl">{first.title}</h2>
                    <p className="mt-1 text-lg leading-relaxed text-stone-700">{facts(first)}</p>
                    <Actions paper={first} />
                  </section>
                )}
                <ul className={first ? "mt-4" : ""}>
                  {more.map((p) => (
                    <li key={p._id} className="border-b border-stone-200 py-5">
                      <h2 className="break-words text-xl font-semibold leading-snug text-stone-900">{p.title}</h2>
                      <p className="mt-1 text-base text-stone-700">{facts(p)}</p>
                      <Actions paper={p} />
                    </li>
                  ))}
                  {soon.map((p) => (
                    <li key={p._id} className="flex items-center justify-between gap-4 border-b border-stone-200 py-4">
                      <span className="min-w-0">
                        <span className="block break-words text-lg font-semibold leading-snug text-stone-900">{p.title}</span>
                        <span className="text-base text-stone-700">{examDate(p.date)}</span>
                      </span>
                      <span className="flex-shrink-0 text-base text-stone-600">শিগগির আসছে</span>
                    </li>
                  ))}
                </ul>
              </div>

              <aside className="min-w-0 space-y-10">
                {first && (
                  <section>
                    <h2 className="font-display text-2xl font-bold text-stone-900">সাবজেক্ট ধরে প্র্যাকটিস</h2>
                    <p className="text-base text-stone-700">{first.title} থেকে</p>
                    <ul className="mt-2">
                      {first.subjects.map((s) => (
                        <li key={s.subject} className="border-b border-stone-200">
                          <Link to={`/exams/${first.slug}?subject=${s.subject}`} className={`flex min-h-12 items-center justify-between gap-3 rounded text-lg text-stone-900 hover:underline ${focus}`}>
                            {subjectBn(s.subject)}
                            <span className="text-base text-stone-600">{bnNumber(s.count)}টা</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {!!mine?.data.attempts.length && (
                  <section>
                    <h2 className="font-display text-2xl font-bold text-stone-900">তোমার আগের টেস্ট</h2>
                    <ul className="mt-2">
                      {mine.data.attempts.map((a) => (
                        <li key={a._id} className="flex items-baseline justify-between gap-3 border-b border-stone-200 py-3">
                          <span className="min-w-0">
                            <span className="block break-words text-base font-semibold leading-snug text-stone-900">{a.title}</span>
                            <span className="text-base text-stone-600">{examDate(a.at)}</span>
                          </span>
                          <span className="whitespace-nowrap text-lg font-semibold tabular-nums text-stone-900">{bnMark(a.score)} / {bnNumber(a.outOf)}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </aside>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default ExamHub;
