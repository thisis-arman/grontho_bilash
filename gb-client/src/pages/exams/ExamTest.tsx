import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { container, focus, pageTitle, sectionTitle, textLink } from "../../components/ui/page";
import { bnNumber } from "../../i18n/labels";
import { useAppSelector } from "../../redux/hooks";
import { useCurrentToken } from "../../redux/features/auth/authSlice";
import { ExamPaper, ExamQuestion, subjectBn, useFinishExamMutation, useGetExamQuery } from "../../redux/features/exam/examApi";
import { usePageMeta } from "../../utils/usePageMeta";
import { primary, secondary } from "../tuitions/parts";
import { bnClock, bnMark, bnMinutes, minutesFor, readTest, scoreOf, TestRun, writeTest } from "./exam";
import { LoadError, Loading, Meter, Overview, QuestionView, Steps } from "./parts";

// A whole paper against the clock. The run lives in this browser, so a
// refresh or a closed tab loses nothing; the clock keeps going meanwhile.
const ExamTest = () => {
  const { slug = "" } = useParams();
  const { data, isLoading, isError, error, refetch } = useGetExamQuery(slug);
  const paper = data?.data.paper;
  usePageMeta(paper && `${paper.title}: টেস্ট`, undefined, undefined, { noindex: true });
  if (isLoading) return <Loading />;
  if (isError || !data || !paper || !data.data.questions.length) return <LoadError missing={!isError || (error as { status?: number } | undefined)?.status === 404} onRetry={refetch} />;
  return (
    <div className="bg-white">
      <Test key={slug} paper={paper} questions={data.data.questions} />
    </div>
  );
};

const Test = ({ paper, questions }: { paper: ExamPaper; questions: ExamQuestion[] }) => {
  const [run, setRun] = useState<TestRun | null>(() => readTest(paper.slug));
  const update = useCallback(
    (next: TestRun | null) => {
      writeTest(paper.slug, next);
      setRun(next);
      if (!next || next.finishedAt) window.scrollTo(0, 0);
    },
    [paper.slug]
  );
  if (!run) return <Start paper={paper} onStart={() => update({ startedAt: Date.now(), seconds: minutesFor(paper) * 60, answers: {}, at: 0 })} />;
  if (run.finishedAt) return <Result paper={paper} questions={questions} run={run} update={update} />;
  return <Running paper={paper} questions={questions} run={run} update={update} />;
};

const Start = ({ paper, onStart }: { paper: ExamPaper; onStart: () => void }) => (
  <div className={`${container} py-10 sm:py-14`}>
    <h1 className={pageTitle}>{paper.title}</h1>
    <ul className="mt-5 max-w-xl list-disc space-y-2 pl-5 text-lg leading-relaxed text-stone-800 marker:text-amber-500">
      <li>
        {bnNumber(paper.ready)}টা প্রশ্ন, সময় {bnMinutes(minutesFor(paper))}।
        {paper.ready < paper.total && ` আসল পরীক্ষায় ${bnNumber(paper.total)}টা প্রশ্ন ছিল, বাকিগুলো আমরা যোগ করছি। তাই সময়ও সেই হিসাবে কম।`}
      </li>
      {paper.negative > 0 && <li>ঠিক হলে ১ নম্বর, ভুল হলে {bnMark(paper.negative)} নম্বর কাটা। না পারলে ছেড়ে দিতে পারো।</li>}
      <li>একবার শুরু করলে টাইমার আর থামবে না, পেজ বন্ধ করলেও না।</li>
    </ul>
    <div className="mt-7 flex flex-wrap gap-3">
      <button type="button" onClick={onStart} className={primary}>টেস্ট শুরু করো</button>
      <Link to={`/exams/${paper.slug}`} className={secondary}>আগে প্র্যাকটিস করি</Link>
    </div>
  </div>
);

interface StageProps {
  paper: ExamPaper;
  questions: ExamQuestion[];
  run: TestRun;
  update: (run: TestRun | null) => void;
}

const Running = ({ paper, questions, run, update }: StageProps) => {
  const endsAt = run.startedAt + run.seconds * 1000;
  const [now, setNow] = useState(Date.now);
  const [showAll, setShowAll] = useState(false);
  const [asking, setAsking] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const at = Math.min(run.at, questions.length - 1);
  const q = questions[at];
  const answered = questions.filter((item) => run.answers[item._id] !== undefined).length;

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (left === 0) update({ ...run, finishedAt: endsAt });
  }, [left, run, endsAt, update]);

  const scroll = () => requestAnimationFrame(() => top.current?.scrollIntoView({ block: "start" }));
  const go = (index: number) => {
    update({ ...run, at: index });
    setShowAll(false);
    setAsking(false);
    scroll();
  };
  const choose = (choice: number) => {
    const answers = { ...run.answers };
    if (answers[q._id] === choice) delete answers[q._id];
    else answers[q._id] = choice;
    update({ ...run, answers });
  };
  const ask = () => {
    setAsking(true);
    setShowAll(true);
    scroll();
  };

  const finish = (
    <div className="mb-6">
      {asking ? (
        <div role="alert" className="rounded-2xl bg-stone-100 p-4">
          <p className="text-lg font-semibold leading-snug text-stone-900">{answered < questions.length ? `${bnNumber(questions.length - answered)}টা প্রশ্ন এখনো বাকি। জমা দেবে?` : "সব উত্তর দিয়েছ। জমা দেবে?"}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => update({ ...run, finishedAt: Date.now() })} className={primary}>হ্যাঁ, জমা দাও</button>
            <button type="button" onClick={() => { setAsking(false); setShowAll(false); }} className={secondary}>না, আরও দেখি</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={ask} className={`${secondary} w-full`}>টেস্ট জমা দাও</button>
      )}
    </div>
  );
  const overview = <Overview questions={questions} at={at} markOf={(item) => (run.answers[item._id] === undefined ? "" : "done")} onGo={go} />;

  return (
    <div ref={top} className={`${container} scroll-mt-20 pb-32 pt-6 lg:scroll-mt-28 lg:pb-20 lg:pt-10`}>
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <div className="sticky top-16 z-10 -mx-4 bg-white px-4 pb-3 pt-2 lg:static lg:mx-0 lg:p-0">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h1 className="break-words text-lg font-semibold leading-snug text-stone-900">{paper.title}</h1>
                <button type="button" onClick={() => { setShowAll(!showAll); setAsking(false); scroll(); }} className={`min-h-11 rounded text-base font-semibold text-stone-900 underline decoration-amber-500 decoration-2 underline-offset-4 lg:hidden ${focus}`}>
                  {showAll ? "প্রশ্নে ফেরো" : "সব প্রশ্ন দেখো বা জমা দাও"}
                </button>
              </div>
              <p className="flex-shrink-0 text-right">
                <span role="timer" className={`block font-display text-2xl font-bold tabular-nums leading-tight ${left < 300 ? "text-red-700" : "text-stone-900"}`}>{bnClock(left)}</span>
                <span className="text-base text-stone-600">সময় বাকি</span>
              </p>
            </div>
            <Meter done={answered} total={questions.length} />
          </div>
          {showAll && (
            <div className="mt-5 lg:hidden">
              {finish}
              {overview}
            </div>
          )}
          <div className={showAll ? "mt-6 hidden lg:block" : "mt-5"}>
            <QuestionView key={q._id} question={q} chosen={run.answers[q._id]} onChoose={choose} mode="pick" label={`${subjectBn(q.subject)}, প্রশ্ন ${bnNumber(q.no)}`} />
            <p className="mt-4 text-base leading-relaxed text-stone-600">উত্তর বদলাতে অন্যটায় চাপ দাও। একই উত্তরে আবার চাপ দিলে মুছে যাবে।</p>
            <Steps at={at} total={questions.length} onGo={go} last={{ label: "জমা দাও", onClick: ask }} />
          </div>
        </div>
        <aside className="hidden lg:block">
          <div className="sticky top-28 max-h-[calc(100vh-9rem)] overflow-y-auto p-1">
            {finish}
            {overview}
          </div>
        </aside>
      </div>
    </div>
  );
};

const PARTS = [
  { key: "right", name: "ঠিক", color: "bg-emerald-400" },
  { key: "wrong", name: "ভুল", color: "bg-red-300" },
  { key: "blank", name: "ছেড়ে দিয়েছ", color: "bg-stone-300" },
] as const;

const Result = ({ paper, questions, run, update }: StageProps) => {
  const token = useAppSelector(useCurrentToken);
  const [save, { isError }] = useFinishExamMutation();
  const sending = useRef(false);
  const score = scoreOf(questions, run.answers, paper.negative);
  const weak = [...score.bySubject].filter((s) => s.wrong > 0).sort((a, b) => b.wrong / b.outOf - a.wrong / a.outOf || b.wrong - a.wrong)[0];

  const send = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    // Only answers to questions that are still there.
    const live = new Set(questions.map((q) => q._id));
    const answers = Object.fromEntries(Object.entries(run.answers).filter(([id]) => live.has(id)));
    try {
      await save({ slug: paper.slug, answers, seconds: Math.round(((run.finishedAt ?? run.startedAt) - run.startedAt) / 1000) }).unwrap();
      update({ ...run, saved: true });
    } catch {
      sending.current = false; // The button below tries again.
    }
  }, [questions, run, paper.slug, save, update]);
  useEffect(() => {
    if (token && !run.saved) void send();
    // Once on arrival, and again after signing in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <div className={`${container} py-10 sm:py-14`}>
      <h1 className="break-words text-lg font-semibold text-stone-700">{paper.title}</h1>
      <div className="mt-2 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
        <div className="min-w-0">
          <h2 className={pageTitle}>তোমার স্কোর</h2>
          <p className="mt-4 flex flex-wrap items-baseline gap-x-4">
            <span className="font-display text-7xl font-extrabold leading-none text-stone-900 sm:text-8xl">{bnMark(score.score)}</span>
            <span className="text-xl text-stone-700">{bnNumber(score.outOf)}-এর মধ্যে</span>
          </p>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-stone-800">
            {bnNumber(score.right)}টা ঠিক, {bnNumber(score.wrong)}টা ভুল, {bnNumber(score.blank)}টা ছেড়ে দিয়েছ।
            {score.lost > 0 && ` নেগেটিভ মার্কিংয়ে ${bnMark(score.lost)} নম্বর কাটা গেছে।`}
            {score.outOf < questions.length && ` ${bnNumber(questions.length - score.outOf)}টা প্রশ্নে একটা ঠিক উত্তর নেই, তাই ওগুলো হিসাবে ধরিনি।`}
          </p>

          <h2 className={`${sectionTitle} mt-10`}>কোন সাবজেক্টে কত পেলে</h2>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-base text-stone-700">
            {PARTS.map((p) => (
              <li key={p.key} className="flex items-center gap-2"><span className={`h-4 w-4 rounded ${p.color}`} />{p.name}</li>
            ))}
          </ul>
          <ul className="mt-3">
            {score.bySubject.map((s) => (
              <li key={s.subject} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b border-stone-200 py-3.5 sm:grid-cols-[10rem_minmax(0,1fr)_6rem]">
                <span className="text-lg font-semibold leading-snug text-stone-900">{subjectBn(s.subject)}</span>
                <span className="text-right text-lg font-semibold tabular-nums text-stone-900 sm:order-3">{bnMark(s.score)} / {bnNumber(s.outOf)}</span>
                <span className="col-span-2 flex h-8 gap-0.5 sm:col-span-1">
                  {PARTS.map((p) =>
                    s[p.key] ? (
                      <span key={p.key} title={`${p.name}: ${bnNumber(s[p.key])}`} style={{ flexGrow: s[p.key], flexBasis: 0 }} className={`grid min-w-7 place-items-center rounded-md text-base font-semibold text-stone-900 ${p.color}`}>{bnNumber(s[p.key])}</span>
                    ) : null
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <aside className="h-fit rounded-2xl bg-stone-100 p-5 sm:p-6">
          <h2 className="font-display text-2xl font-bold leading-snug text-stone-900">{weak ? `${subjectBn(weak.subject)}: এখানে একটু বেশি সময় দাও` : score.right ? "একটাও ভুল হয়নি, দারুণ!" : "এবার উত্তরগুলো দেখে নাও"}</h2>
          {weak && <p className="mt-2 text-lg leading-relaxed text-stone-800">{bnNumber(weak.outOf)}টার মধ্যে {bnNumber(weak.wrong)}টা ভুল হয়েছে।</p>}
          <div className="mt-4 grid gap-2.5">
            {score.wrong > 0 && <Link to={`/exams/${paper.slug}?from=mistakes`} className={primary}>{bnNumber(score.wrong)}টা ভুল আবার করো</Link>}
            <Link to={`/exams/${paper.slug}?from=test`} className={score.wrong ? secondary : primary}>সব উত্তর দেখো</Link>
            <button type="button" onClick={() => update(null)} className={`${textLink} justify-self-start`}>আবার টেস্ট দাও</button>
          </div>
          <p className="mt-4 border-t border-stone-300 pt-4 text-base leading-relaxed text-stone-700" aria-live="polite">
            {run.saved ? "স্কোরটা তোমার অ্যাকাউন্টে সেভ হয়েছে।" : token ? (isError ? <>স্কোরটা সেভ হলো না। <button type="button" onClick={send} className={textLink}>আবার চেষ্টা করো</button></> : "সেভ হচ্ছে...") : <><Link to="/login" state={{ from: `/exams/${paper.slug}/test` }} className={textLink}>লগইন করো</Link>, তাহলে স্কোর আর ভুলগুলো সেভ থাকবে।</>}
          </p>
        </aside>
      </div>
      <Link to={`/exams?exam=${paper.exam}`} className={`${textLink} mt-8`}>অন্য প্রশ্ন দেখো</Link>
    </div>
  );
};

export default ExamTest;
