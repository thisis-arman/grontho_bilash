import { Plus, Trash2 } from "lucide-react";
import { btn, Field, inputClass } from "../../../../components/dashboard/ui";
import type { JobDetails, JobPosition } from "../../../../redux/features/notice/noticeApi";

// What the circular says, for the job card and its page. Everything is optional.

export const emptyDetails: JobDetails = { positions: [] };
const number = (value: string) => (value ? Number(value) : null);

// Drops blank rows and blank text, so an untouched form saves no details at all.
export const cleanDetails = (d?: JobDetails | null): JobDetails | null => {
  if (!d) return null;
  const positions = d.positions.filter((p) => p.name.trim() || p.posts || p.grade || p.payMin || p.payMax || p.education?.trim());
  const rest = Object.fromEntries(Object.entries(d).filter(([key, v]) => key !== "positions" && v !== null && v !== undefined && v !== ""));
  if (typeof rest.applyFrom === "string") rest.applyFrom = rest.applyFrom.slice(0, 10);
  return positions.length || Object.keys(rest).length ? { ...rest, positions } : null;
};

type Props = { value: JobDetails; onChange: (next: JobDetails) => void };

const JobDetailsFields = ({ value, onChange }: Props) => {
  const set = (patch: Partial<JobDetails>) => onChange({ ...value, ...patch });
  const setRow = (i: number, patch: Partial<JobPosition>) => set({ positions: value.positions.map((p, n) => (n === i ? { ...p, ...patch } : p)) });
  const total = value.positions.reduce((n, p) => n + (p.posts ?? 0), 0);

  const text = (key: keyof Omit<JobDetails, "positions">, label: string, max: number, placeholder: string, hint?: string) => (
    <Field label={label} hint={hint}>
      <input value={(value[key] as string) ?? ""} maxLength={max} placeholder={placeholder} onChange={(e) => set({ [key]: e.target.value })} className={inputClass} />
    </Field>
  );
  const num = (i: number, key: "posts" | "grade" | "payMin" | "payMax", label: string, max: number) => (
    <label className="block min-w-0 text-sm font-semibold text-stone-700">
      {label}
      <input type="number" min={1} max={max} value={value.positions[i][key] ?? ""} onChange={(e) => setRow(i, { [key]: number(e.target.value) })} className={`${inputClass} mt-1`} />
    </label>
  );

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-stone-700">Posts in this circular</p>
        <ul className="mt-2 space-y-3">
          {value.positions.map((p, i) => (
            <li key={i} className="rounded-lg border border-stone-200 bg-white p-3">
              <div className="flex items-end gap-2">
                <label className="block min-w-0 flex-1 text-sm font-semibold text-stone-700">
                  Post {i + 1}
                  <input required minLength={2} maxLength={150} value={p.name} placeholder="সার্ভেয়ার" onChange={(e) => setRow(i, { name: e.target.value })} className={`${inputClass} mt-1`} />
                </label>
                <button type="button" aria-label={`Remove post ${i + 1}`} onClick={() => set({ positions: value.positions.filter((_, n) => n !== i) })} className={btn.icon}>
                  <Trash2 size={16} />
                </button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {num(i, "posts", "How many", 1_000_000)}
                {num(i, "grade", "Grade", 20)}
                {num(i, "payMin", "Pay from", 10_000_000)}
                {num(i, "payMax", "Pay to", 10_000_000)}
              </div>
              <label className="mt-2 block text-sm font-semibold text-stone-700">
                Education and experience
                <input maxLength={300} value={p.education ?? ""} placeholder="সার্ভে ডিপ্লোমা" onChange={(e) => setRow(i, { education: e.target.value })} className={`${inputClass} mt-1`} />
              </label>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button type="button" disabled={value.positions.length >= 80} onClick={() => set({ positions: [...value.positions, { name: "" }] })} className={btn.secondary}>
            <Plus size={16} /> Add a post
          </button>
          {total > 0 && <span className="text-sm font-semibold text-stone-700">Total: {total}</span>}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Youngest age">
          <input type="number" min={1} max={99} value={value.ageMin ?? ""} onChange={(e) => set({ ageMin: number(e.target.value) })} className={inputClass} />
        </Field>
        <Field label="Oldest age">
          <input type="number" min={1} max={99} value={value.ageMax ?? ""} onChange={(e) => set({ ageMax: number(e.target.value) })} className={inputClass} />
        </Field>
        <Field label="Applications open on">
          <input type="date" value={value.applyFrom?.slice(0, 10) ?? ""} onChange={(e) => set({ applyFrom: e.target.value || null })} className={inputClass} />
        </Field>
        {text("closingTime", "Closing time on the last date", 40, "বিকাল ৫টা")}
        <Field label="Where to apply">
          <input type="url" maxLength={500} value={value.applyUrl ?? ""} placeholder="https://lged.teletalk.com.bd" onChange={(e) => set({ applyUrl: e.target.value })} className={inputClass} />
        </Field>
        {text("fee", "Application fee", 200, "১১২ টাকা")}
        {text("educationText", "Education, in a few words", 300, "সার্ভে ডিপ্লোমা বা স্নাতক", "Shown on the card.")}
        {text("experience", "Experience", 200, "কমপক্ষে ২ বছর")}
        {text("salary", "Pay, in words", 120, "আলোচনা সাপেক্ষে", "Only if it is not a scale in Taka.")}
        {text("place", "Place of work", 150, "ঢাকা")}
        {text("employer", "Employer, if another office published it", 100, "ডেসকো")}
      </div>
      <Field label="Anything else students must know">
        <textarea rows={3} maxLength={1000} value={value.note ?? ""} onChange={(e) => set({ note: e.target.value })} className={inputClass} />
      </Field>
    </div>
  );
};

export default JobDetailsFields;
