import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { container, focus, textLink } from "../../components/ui/page";
import { bnNumber } from "../../i18n/labels";
import { useAppSelector } from "../../redux/hooks";
import { useCurrentToken } from "../../redux/features/auth/authSlice";
import { ExamQuestion, subjectBn, usePractiseQuestionMutation } from "../../redux/features/exam/examApi";
import { primary, secondary } from "../tuitions/parts";
import { Answers, scoreOf } from "./exam";
import { Explanation, Mark, Meter, Overview, QuestionView, Steps } from "./parts";

interface Props {
  title: string;
  back: { to: string; label: string };
  questions: (ExamQuestion & { from?: string })[];
  // Answers given earlier; `onChange` keeps them for next time.
  start?: Answers;
  onChange?: (answers: Answers) => void;
  // Reading answers after a test: nothing is saved as practice.
  reviewing?: boolean;
}

// One question at a time, with the answer shown straight away.
const PracticeRunner = ({ title, back, questions, start = {}, onChange, reviewing = false }: Props) => {
  const token = useAppSelector(useCurrentToken);
  const [practise] = usePractiseQuestionMutation();
  const [answers, setAnswers] = useState<Answers>(start);
  const [at, setAt] = useState(() => (reviewing ? 0 : Math.max(0, questions.findIndex((q) => start[q._id] === undefined))));
  const [view, setView] = useState<"question" | "all" | "end">(() => (!reviewing && questions.every((q) => start[q._id] !== undefined) ? "end" : "question"));
  const top = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (moved.current) top.current?.scrollIntoView({ block: "start" });
  }, [at, view]);
  const go = (index: number) => {
    moved.current = true;
    setAt(index);
    setView("question");
  };
  const show = (next: typeof view) => {
    moved.current = true;
    setView(next);
  };

  const q = questions[at];
  const isDone = (item: ExamQuestion) => answers[item._id] !== undefined || reviewing;
  const score = scoreOf(questions, answers, 0);
  const done = questions.filter((item) => answers[item._id] !== undefined).length;
  const markOf = (item: ExamQuestion): Mark => (answers[item._id] === undefined ? "" : item.answer === null ? "done" : answers[item._id] === item.answer ? "right" : "wrong");

  const choose = (choice: number) => {
    const next = { ...answers, [q._id]: choice };
    setAnswers(next);
    onChange?.(next);
    // Keeps the list of mistakes. Not worth stopping anyone if it fails.
    if (token) practise({ id: q._id, choice });
  };
  const again = (ids: string[]) => {
    const next = { ...answers };
    ids.forEach((id) => delete next[id]);
    setAnswers(next);
    onChange?.(next);
    go(Math.max(0, questions.findIndex((item) => ids.includes(item._id))));
  };

  const overview = <Overview questions={questions} at={view === "question" ? at : -1} markOf={markOf} onGo={go} />;
  return (
    <div className="bg-white">
      <div ref={top} className={`${container} scroll-mt-20 pb-32 pt-6 lg:scroll-mt-28 lg:pb-20 lg:pt-10`}>
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h1 className="break-words text-lg font-semibold leading-snug text-stone-900">{title}</h1>
                <Link to={back.to} className={`${textLink} text-base`}>{back.label}</Link>
              </div>
              <button type="button" onClick={() => show(view === "all" ? "question" : "all")} className={`min-h-11 flex-shrink-0 rounded px-1 text-base font-semibold text-stone-900 underline decoration-amber-500 decoration-2 underline-offset-4 lg:hidden ${focus}`}>
                {view === "all" ? "প্রশ্নে ফেরো" : "সব প্রশ্ন"}
              </button>
            </div>
            <Meter done={reviewing ? at + 1 : done} total={questions.length} />

            {view === "all" && <div className="mt-6 lg:hidden">{overview}</div>}

            {view === "end" && (
              <section className="mt-8">
                <h2 className="font-display text-3xl font-bold text-stone-900">{score.right === score.outOf ? "দারুণ, সবগুলো ঠিক!" : done < questions.length ? "এখানে এসে থামলে" : "এই সেট শেষ!"}</h2>
                <p className="mt-2 text-lg leading-relaxed text-stone-800">
                  {bnNumber(done)}টা করেছ, {bnNumber(score.right)}টা ঠিক হয়েছে{score.wrong > 0 && `, ${bnNumber(score.wrong)}টা ভুল`}।
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  {done < questions.length && <button type="button" onClick={() => go(questions.findIndex((item) => answers[item._id] === undefined))} className={primary}>বাকিগুলো করো</button>}
                  {score.wrong > 0 && <button type="button" onClick={() => again(score.wrongIds)} className={done < questions.length ? secondary : primary}>ভুলগুলো আবার করো</button>}
                  <Link to={back.to} className={secondary}>{back.label}</Link>
                  <button type="button" onClick={() => again(questions.map((item) => item._id))} className={`${textLink} px-1`}>প্রথম থেকে শুরু করো</button>
                </div>
                {!token && score.wrong > 0 && (
                  <p className="mt-6 text-base leading-relaxed text-stone-700">
                    <Link to="/login" state={{ from: window.location.pathname + window.location.search }} className={textLink}>লগইন করলে</Link> ভুলগুলো জমা থাকবে, পরে শুধু ওগুলোই করতে পারবে।
                  </p>
                )}
              </section>
            )}

            {view === "question" && (
              <div className="mt-6">
                <QuestionView
                  key={q._id}
                  question={q}
                  // A question left blank in the test still shows its answer.
                  chosen={answers[q._id] ?? (reviewing ? -1 : undefined)}
                  onChoose={choose}
                  mode="reveal"
                  label={`${q.from ? `${q.from}, ` : ""}${subjectBn(q.subject)}, প্রশ্ন ${bnNumber(q.no)}`}
                />
                {reviewing && answers[q._id] === undefined && <p className="mt-3 text-base text-stone-700">এটা তুমি ছেড়ে দিয়েছিলে।</p>}
                {isDone(q) && <Explanation question={q} />}
                <Steps at={at} total={questions.length} onGo={go} last={{ label: "শেষ করো", onClick: () => show("end") }} />
              </div>
            )}
          </div>
          <aside className="hidden lg:block">
            <div className="sticky top-28 max-h-[calc(100vh-9rem)] overflow-y-auto p-1">{overview}</div>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default PracticeRunner;
