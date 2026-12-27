import { FormEvent, useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { btn, errorMessage, inputClass } from "../../../../components/dashboard/ui";
import { textLink } from "../../../../components/ui/page";
import { Board, OwnExam, useSaveExamsMutation } from "../../../../redux/features/board/boardApi";
import { examDay, untilExam } from "../../../courses/examDates";
import { dayKey } from "../../../notices/noticeDates";
import { card, FormPage, Switch } from "./parts";

// The official dates (read only) and the exams a student types in. Every
// change is saved at once.
const ExamsForm = ({ board, onBack }: { board: Board; onBack: () => void }) => {
  const [save, { isLoading }] = useSaveExamsMutation();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [error, setError] = useState("");
  const today = dayKey(new Date());
  const own = board.ownExams.filter((e) => e.date >= today);
  const official = board.exams.filter((e) => !e.own);

  const store = async (ownExams: OwnExam[], hideRoutine: boolean, done: string) => {
    try {
      await save({ ownExams, hideRoutine }).unwrap();
      toast.success(done);
      return true;
    } catch (err) {
      setError(errorMessage(err, "সেভ করা গেল না। নেট দেখে আবার চেষ্টা করো।"));
      return false;
    }
  };

  const add = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (!title.trim()) return setError("কোন পরীক্ষা, সেটা লেখো।");
    if (!date) return setError("পরীক্ষার তারিখ দাও।");
    if (date < today) return setError("তারিখটা পার হয়ে গেছে। আজ বা সামনের কোনো দিন দাও।");
    if (await store([...own, { title: title.trim(), date }], board.hideRoutine, "পরীক্ষা যোগ হয়েছে")) {
      setTitle("");
      setDate("");
    }
  };

  return (
    <FormPage title="তোমার পরীক্ষা" desc="আগের দিন ইমেইলে মনে করিয়ে দেব।" onBack={onBack}>
      <form onSubmit={add} noValidate className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5">
        <h2 className="font-display text-xl font-bold text-stone-900">নিজের পরীক্ষা যোগ করো</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-[minmax(0,1fr)_13rem]">
          <label className="block min-w-0">
            <span className="mb-1.5 block text-base font-semibold text-stone-700">কোন পরীক্ষা</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="যেমন: পদার্থবিজ্ঞান ১ম পত্র" className={inputClass} />
          </label>
          <label className="block min-w-0">
            <span className="mb-1.5 block text-base font-semibold text-stone-700">কবে</span>
            <input type="date" value={date} min={today} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          </label>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-base font-semibold text-red-700">
            {error}
          </p>
        )}
        <button type="submit" disabled={isLoading} className={`${btn.primary} mt-4`}>
          {isLoading ? "সেভ হচ্ছে..." : "যোগ করো"}
        </button>
        {own.length > 0 && (
          <ul className="mt-4 divide-y divide-stone-100 border-t border-stone-100">
            {own.map((e, i) => (
              <li key={`${e.date}-${e.title}-${i}`} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-lg font-semibold text-stone-900">{e.title}</span>
                  <span className="block text-base text-stone-600">
                    {examDay(e.date)}, {untilExam(e.date)}
                  </span>
                </span>
                <button type="button" disabled={isLoading} onClick={() => store(own.filter((_, x) => x !== i), board.hideRoutine, "মুছে ফেলা হয়েছে")} aria-label={`${e.title} মুছে ফেলো`} className={btn.icon}>
                  <Trash2 size={18} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </form>

      {board.routine && (
        <section className="mt-6">
          <h2 className="font-display text-xl font-bold text-stone-900">{board.routine.label}</h2>
          <p className="mt-1 text-base text-stone-600">
            {board.routine.found ? `প্রতিদিন ${board.routine.time}য় শুরু। ডেট বদলাতে পারে, প্রবেশপত্রের সাথে মিলিয়ে নিও।` : "তোমার বিষয়ের কোড একেক শাখায় একেক রকম। নোটিশ দেখে ওপরে নিজের ডেটগুলো বসাও।"}
          </p>
          <a href={board.routine.notice} target="_blank" rel="noopener noreferrer" className={textLink}>
            মূল রুটিন (PDF)
          </a>
          {board.routine.found && (
            <div className={`${card} mt-2`}>
              <Switch
                label="এই রুটিনটা আমার"
                desc="অন্য বর্ষ বা অন্য সেশনের পরীক্ষা দিলে বন্ধ করো"
                checked={!board.hideRoutine}
                disabled={isLoading}
                onChange={(on) => store(own, !on, on ? "রুটিন দেখানো হচ্ছে" : "রুটিন সরানো হয়েছে")}
              />
              {official.map((e) => (
                <div key={e.date} className="px-4 py-3 sm:px-5">
                  <p className="break-words text-lg font-semibold text-stone-900">{e.title}</p>
                  <p className="text-base text-stone-600">
                    {examDay(e.date)}, {untilExam(e.date)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </FormPage>
  );
};

export default ExamsForm;
