import { Fragment, ReactNode, useState } from "react";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "../../components/dashboard/ui";
import { focus, inputClass, textLink } from "../../components/ui/page";
import { bnNumber } from "../../i18n/labels";
import { ExamQuestion, subjectBn, useReportQuestionMutation } from "../../redux/features/exam/examApi";
import { primary, secondary } from "../tuitions/parts";
import { LETTERS } from "./exam";

// Powers like x^(3/2), low digits (N₂O) and recurring digits (0.4̇) have no plain-text form that
// every phone can draw, so they are built here.
const MATH = /\^(?:\(((?:[^()]|\([^()]*\))*)\)|(\w))|(\d)\u0307|([₀-₉]+)/g;
export const RichText = ({ text }: { text: string }) => {
  const out: ReactNode[] = [];
  let from = 0;
  for (const m of text.matchAll(MATH)) {
    out.push(text.slice(from, m.index));
    out.push(
      m[3] ? (
        <span key={m.index} className="relative">
          {m[3]}
          <span aria-hidden="true" className="absolute left-1/2 top-0 h-[0.16em] w-[0.16em] -translate-x-1/2 rounded-full bg-current" />
        </span>
      ) : m[4] ? (
        <sub key={m.index}>{[...m[4]].map((d) => "₀₁₂₃₄₅₆₇₈₉".indexOf(d)).join("")}</sub>
      ) : (
        <sup key={m.index}>{m[1] ?? m[2]}</sup>
      )
    );
    from = m.index! + m[0].length;
  }
  out.push(text.slice(from));
  return <>{out.map((part, i) => (typeof part === "string" ? <Fragment key={`t${i}`}>{part}</Fragment> : part))}</>;
};

const figureSrc = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

// "reveal" shows what was right once something is picked; "pick" is a test.
export const QuestionView = ({ question, chosen, onChoose, mode, label }: { question: ExamQuestion; chosen?: number; onChoose: (choice: number) => void; mode: "reveal" | "pick"; label: string }) => {
  const open = mode === "reveal" && chosen !== undefined;
  return (
    <div>
      <p className="text-base text-stone-600">{label}</p>
      <h2 className="mt-1 whitespace-pre-line break-words text-xl font-semibold leading-relaxed text-stone-900 sm:text-2xl sm:leading-relaxed">
        <RichText text={question.text} />
      </h2>
      {question.figure && (
        // An <img>, so nothing inside the drawing can run on the page.
        <div className="mt-4 w-fit max-w-full rounded-xl bg-[#fff] p-4">
          <img src={figureSrc(question.figure)} alt="প্রশ্নের চিত্র" className="h-auto max-w-full" />
        </div>
      )}
      <ul className="mt-5 grid gap-2.5 sm:gap-3">
        {question.options.map((option, i) => {
          const isRight = open && i === question.answer;
          const isWrong = open && i === chosen && question.answer !== null && !isRight;
          const isPicked = i === chosen && !isRight && !isWrong;
          const box = isRight
            ? "border-emerald-600 bg-emerald-50"
            : isWrong
              ? "border-red-500 bg-red-50"
              : isPicked
                ? "border-amber-500 bg-amber-50"
                : "border-stone-300 bg-white";
          const badge = isRight ? "border-emerald-700 bg-emerald-700 text-white" : isWrong ? "border-red-700 bg-red-700 text-white" : isPicked ? "border-amber-400 bg-amber-400 text-stone-950" : "border-stone-300";
          const says = isRight ? (i === chosen ? "ঠিক হয়েছে" : "সঠিক উত্তর") : isWrong || (isPicked && open) ? "তোমার উত্তর" : "";
          return (
            <li key={i}>
              <button
                type="button"
                aria-pressed={mode === "pick" ? i === chosen : undefined}
                disabled={open}
                onClick={() => onChoose(i)}
                className={`flex min-h-14 w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border px-3.5 py-2.5 text-left text-lg text-stone-900 transition-colors ${box} ${open ? "" : "hover:border-stone-500"} ${focus}`}
              >
                <span className={`grid h-9 w-9 flex-shrink-0 place-items-center rounded-full border text-base ${badge}`}>
                  {isRight ? <Check size={18} aria-hidden="true" /> : isWrong ? <X size={18} aria-hidden="true" /> : LETTERS[i]}
                </span>
                <span className="min-w-0 flex-1 break-words leading-snug">
                  <RichText text={option} />
                </span>
                {says && <span className={`ml-auto text-base font-semibold ${isRight ? "text-emerald-800" : isWrong ? "text-red-700" : "text-stone-700"}`}>{says}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export const Explanation = ({ question }: { question: ExamQuestion }) => (
  <section className="mt-6 border-t border-stone-200 pt-5">
    <h3 className="font-display text-xl font-bold text-stone-900">{question.answer === null ? "এই প্রশ্নে একটা ঠিক উত্তর নেই" : "ব্যাখ্যা"}</h3>
    <p className="mt-1 whitespace-pre-line break-words text-lg leading-relaxed text-stone-800">
      <RichText text={question.why} />
    </p>
    <Report key={question._id} id={question._id} />
  </section>
);

const Report = ({ id }: { id: string }) => {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const [send, { isLoading }] = useReportQuestionMutation();
  if (sent) return <p className="mt-3 text-base text-stone-700">ধন্যবাদ! আমরা মিলিয়ে দেখব।</p>;
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className={`${textLink} mt-2`}>
        উত্তরে ভুল পেয়েছ? আমাদের জানাও
      </button>
    );
  return (
    <form
      className="mt-4"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await send({ id, text: text.trim() }).unwrap();
          setSent(true);
        } catch (error) {
          toast.error(errorMessage(error, "পাঠানো গেল না, আবার চেষ্টা করো"));
        }
      }}
    >
      <label className="block text-base font-semibold text-stone-900">
        কোথায় ভুল মনে হচ্ছে?
        <textarea autoFocus required minLength={3} maxLength={500} rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="যেমন: উত্তর খ হবে, বোর্ড বইয়ে এমন আছে" className={`${inputClass} mt-2 !h-auto py-3 font-normal`} />
      </label>
      <div className="mt-3 flex gap-2">
        <button type="submit" disabled={isLoading || text.trim().length < 3} className={primary}>পাঠাও</button>
        <button type="button" onClick={() => setOpen(false)} className={secondary}>থাক</button>
      </div>
    </form>
  );
};

export type Mark = "right" | "wrong" | "done" | "";
const MARKS: Record<Mark, string> = {
  right: "border-emerald-200 bg-emerald-200",
  wrong: "border-red-200 bg-red-200",
  done: "border-amber-300 bg-amber-300",
  "": "border-stone-300 bg-white",
};
const SAYS: Record<Mark, string> = { right: "ঠিক", wrong: "ভুল", done: "উত্তর দিয়েছ", "": "বাকি" };

// Every question as a number, by subject: see what is left and jump to it.
export const Overview = ({ questions, at, markOf, onGo }: { questions: ExamQuestion[]; at: number; markOf: (q: ExamQuestion) => Mark; onGo: (index: number) => void }) => {
  const subjects = [...new Set(questions.map((q) => q.subject))];
  const used = (Object.keys(MARKS) as Mark[]).filter((m) => m === "" || questions.some((q) => markOf(q) === m));
  return (
    <div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-base text-stone-700">
        {used.map((m) => (
          <li key={m} className="flex items-center gap-2">
            <span className={`h-4 w-4 rounded border ${MARKS[m]}`} />
            {SAYS[m]}
          </li>
        ))}
      </ul>
      {subjects.map((subject) => (
        <section key={subject} className="mt-4">
          <h3 className="text-base font-semibold text-stone-900">{subjectBn(subject)}</h3>
          <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5">
            {questions.map((q, i) =>
              q.subject !== subject ? null : (
                <button
                  key={q._id}
                  type="button"
                  aria-label={`প্রশ্ন ${bnNumber(q.no)}, ${SAYS[markOf(q)]}`}
                  aria-current={i === at ? "step" : undefined}
                  onClick={() => onGo(i)}
                  className={`h-11 rounded-lg border text-base tabular-nums text-stone-900 ${MARKS[markOf(q)]} ${i === at ? "ring-2 ring-stone-900" : ""} ${focus}`}
                >
                  {bnNumber(q.no)}
                </button>
              )
            )}
          </div>
        </section>
      ))}
    </div>
  );
};

export const Meter = ({ done, total }: { done: number; total: number }) => (
  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-stone-200" aria-hidden="true">
    <div className="h-full origin-left rounded-full bg-amber-400 transition-transform motion-reduce:transition-none" style={{ transform: `scaleX(${total ? done / total : 0})` }} />
  </div>
);

// Previous and next: under the question on a computer, at the thumb on a phone.
export const Steps = ({ at, total, onGo, last }: { at: number; total: number; onGo: (index: number) => void; last: { label: string; onClick: () => void } }) => {
  const end = at === total - 1;
  const buttons = (
    <>
      <button type="button" disabled={at === 0} onClick={() => onGo(at - 1)} className={`${secondary} flex-1 whitespace-nowrap !px-3 lg:flex-none lg:!px-5`}>আগের প্রশ্ন</button>
      <button type="button" onClick={() => (end ? last.onClick() : onGo(at + 1))} className={`${primary} flex-1 whitespace-nowrap !px-3 lg:flex-none lg:!px-6`}>{end ? last.label : "পরের প্রশ্ন"}</button>
    </>
  );
  return (
    <>
      <div className="mt-8 hidden justify-between gap-3 lg:flex">{buttons}</div>
      <div className="gb-glass gb-glass-bottom fixed inset-x-0 bottom-0 z-40 flex gap-2.5 px-4 pt-3 lg:hidden" style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>{buttons}</div>
    </>
  );
};

export const Loading = () => (
  <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6" aria-busy="true" aria-label="লোড হচ্ছে">
    <div className="h-8 w-2/3 rounded-lg bg-stone-200" />
    <div className="mt-6 h-64 rounded-2xl bg-stone-200" />
  </div>
);
export const LoadError = ({ missing, onRetry }: { missing?: boolean; onRetry: () => void }) => (
  <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
    <p className="text-lg text-stone-800">{missing ? "এই প্রশ্নপত্রটা পাওয়া গেল না।" : "লোড হলো না। নেট ঠিক আছে তো?"}</p>
    {!missing && <button type="button" onClick={onRetry} className={textLink}>আবার চেষ্টা করো</button>}
  </div>
);
