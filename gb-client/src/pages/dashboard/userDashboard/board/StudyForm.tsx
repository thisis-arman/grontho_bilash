import { FormEvent, ReactNode, useState } from "react";
import { toast } from "sonner";
import { btn, errorMessage, inputClass } from "../../../../components/dashboard/ui";
import { chip, textLink } from "../../../../components/ui/page";
import { yearLabel } from "../../../../i18n/labels";
import { Interest, Study, useSaveStudyMutation } from "../../../../redux/features/board/boardApi";
import { useGetCurriculaQuery } from "../../../../redux/features/hub/hubApi";
import { LEVELS } from "./levels";
import { FormPage } from "./parts";

const FINISHED = [
  { value: "hsc", label: "HSC" },
  { value: "diploma", label: "ডিপ্লোমা" },
  { value: "degree", label: "অনার্স বা ডিগ্রি" },
  { value: "masters", label: "মাস্টার্স" },
] as const;
const UNIVERSITIES = [
  { value: "nu", label: "জাতীয় বিশ্ববিদ্যালয়" },
  { value: "other", label: "অন্য ভার্সিটি" },
] as const;
const BOARDS = ["ঢাকা", "রাজশাহী", "কুমিল্লা", "যশোর", "চট্টগ্রাম", "বরিশাল", "সিলেট", "দিনাজপুর", "ময়মনসিংহ"];
const INTERESTS: { value: Interest; label: string }[] = [
  { value: "job", label: "চাকরি" },
  { value: "admission", label: "ভর্তি" },
  { value: "tuition", label: "টিউশনি" },
  { value: "books", label: "পুরনো বই" },
  { value: "ielts", label: "IELTS" },
];

const Group = ({ label, children }: { label: string; children: ReactNode }) => (
  <fieldset className="mt-6 first:mt-0">
    <legend className="mb-2 text-lg font-semibold text-stone-900">{label}</legend>
    <div className="flex flex-wrap gap-2">{children}</div>
  </fieldset>
);
const Pick = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) => (
  <button type="button" aria-pressed={on} onClick={onClick} className={chip(on)}>
    {children}
  </button>
);

// Asks only what the chosen level needs, so most students answer three or
// four questions.
const StudyForm = ({ study, first, onDone, onSkip }: { study: Study; first: boolean; onDone: () => void; onSkip: () => void }) => {
  const [form, setForm] = useState<Study>(study);
  const [error, setError] = useState("");
  const [save, { isLoading }] = useSaveStudyMutation();
  const { data: curricula, isLoading: listLoading, isError: listFailed, refetch } = useGetCurriculaQuery();
  const departments = (curricula?.data ?? []).filter((d) => d.level === "Honours").sort((a, b) => (a.departmentBn ?? a.department).localeCompare(b.departmentBn ?? b.department, "bn"));

  const set = (patch: Partial<Study>) => {
    setError("");
    setForm((f) => ({ ...f, ...patch }));
  };
  const { level, university, year } = form;
  const college = level === "honours" || level === "degree" || level === "masters";
  const byYear = level === "honours" || level === "degree";
  const nuHonours = level === "honours" && university === "nu";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const missing = !level
      ? "এখন কী পড়ছ, সেটা দাও।"
      : college && !university
        ? "কোথায় পড়ো, সেটা দাও।"
        : nuHonours && !form.department
          ? "কোন বিষয়ে পড়ো, সেটা দাও।"
          : byYear && (!year || (level === "degree" && year > 3))
            ? "কোন বর্ষে পড়ো, সেটা দাও।"
            : level === "done" && !form.finished
              ? "সবশেষ কী পাশ করেছ, সেটা দাও।"
              : "";
    if (missing) return setError(missing);
    try {
      await save({ ...form, departmentBn: undefined }).unwrap();
      toast.success("সেভ হয়েছে");
      onDone();
    } catch (err) {
      setError(errorMessage(err, "সেভ করা গেল না। নেট দেখে আবার চেষ্টা করো।"));
    }
  };

  return (
    <FormPage title="তুমি কী পড়ো?" desc="বলে দিলে তোমার পরীক্ষা, নোটিশ আর চাকরির খবর এক জায়গায় দেখাব।" onBack={first ? undefined : onSkip}>
      <form onSubmit={submit}>
        <Group label="এখন পড়ছ">
          {LEVELS.map((l) => (
            <Pick key={l.value} on={level === l.value} onClick={() => set({ level: l.value })}>
              {l.label}
            </Pick>
          ))}
        </Group>

        {college && (
          <Group label="কোথায় পড়ো">
            {UNIVERSITIES.map((u) => (
              <Pick key={u.value} on={university === u.value} onClick={() => set({ university: u.value })}>
                {u.label}
              </Pick>
            ))}
          </Group>
        )}

        {nuHonours && (
          <div className="mt-6">
            <label htmlFor="board-department" className="mb-2 block text-lg font-semibold text-stone-900">
              কোন বিষয়
            </label>
            <select id="board-department" value={form.department ?? ""} onChange={(e) => set({ department: e.target.value || undefined })} className={`${inputClass} text-lg`}>
              <option value="">{listLoading ? "লোড হচ্ছে..." : "বিষয় বেছে নাও"}</option>
              {departments.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {d.departmentBn || d.department}
                </option>
              ))}
            </select>
            {listFailed && (
              <button type="button" onClick={refetch} className={textLink}>
                বিষয়গুলো লোড হয়নি, আবার চেষ্টা করো
              </button>
            )}
          </div>
        )}

        {byYear && (
          <Group label="কোন বর্ষ">
            {(level === "degree" ? [1, 2, 3] : [1, 2, 3, 4]).map((y) => (
              <Pick key={y} on={year === y} onClick={() => set({ year: y })}>
                {yearLabel(y)}
              </Pick>
            ))}
          </Group>
        )}

        {(level === "ssc" || level === "hsc") && (
          <Group label="কোন বোর্ড">
            {BOARDS.map((b) => (
              <Pick key={b} on={form.board === b} onClick={() => set({ board: form.board === b ? undefined : b })}>
                {b}
              </Pick>
            ))}
          </Group>
        )}

        {level === "done" && (
          <Group label="সবশেষ কী পাশ করেছ">
            {FINISHED.map((f) => (
              <Pick key={f.value} on={form.finished === f.value} onClick={() => set({ finished: f.value })}>
                {f.label}
              </Pick>
            ))}
          </Group>
        )}

        <Group label="আর কী দেখতে চাও">
          {INTERESTS.map((i) => {
            const on = form.interests.includes(i.value);
            return (
              <Pick key={i.value} on={on} onClick={() => set({ interests: on ? form.interests.filter((x) => x !== i.value) : [...form.interests, i.value] })}>
                {i.label}
              </Pick>
            );
          })}
        </Group>

        {first && <p className="mt-6 text-base text-stone-600">পরীক্ষা বা রেজাল্টের খবর থাকলে ইমেইলে জানাব, দিনে একটার বেশি না। যেকোনো সময় বন্ধ করতে পারবে।</p>}
        {error && (
          <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base font-semibold text-red-700">
            {error}
          </p>
        )}
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button type="submit" disabled={isLoading} className={`${btn.primary} min-h-12 px-6 text-lg`}>
            {isLoading ? "সেভ হচ্ছে..." : first ? "আমার বোর্ড দেখাও" : "সেভ করো"}
          </button>
          {first && (
            <button type="button" onClick={onSkip} className={`${btn.secondary} min-h-12 px-6`}>
              পরে করব
            </button>
          )}
        </div>
      </form>
    </FormPage>
  );
};

export default StudyForm;
