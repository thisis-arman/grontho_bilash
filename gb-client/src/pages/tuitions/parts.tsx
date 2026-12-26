import type { ReactNode } from "react";
import { bnNumber, taka } from "../../i18n/labels";
import { chip, focus, inputClass } from "../../components/ui/page";
import { Area, districtBn, upazilaBn } from "../../utils/area";
import {
  labelOf,
  labelsOf,
  Tutor,
  TuitionPost,
  TUITION_CLASSES,
  TUITION_MODES,
  TUITION_SUBJECTS,
  TUITION_TIMES,
} from "../../redux/features/tuition/tuitionApi";

export { chip, focus };
export const control = `${inputClass} min-w-0`;
export const primary = `inline-flex min-h-12 items-center justify-center rounded-xl bg-amber-400 px-6 text-center text-base font-semibold text-stone-900 transition-colors hover:bg-amber-300 disabled:opacity-50 ${focus}`;
export const secondary = `inline-flex min-h-12 items-center justify-center rounded-xl border border-stone-300 bg-white px-5 text-center text-base font-semibold text-stone-900 transition-colors hover:border-stone-500 disabled:opacity-50 ${focus}`;

// People type numbers in Bangla too.
export const toNumber = (value: string) => {
  const digits = value.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/[^\d]/g, "");
  return digits ? Number(digits) : NaN;
};

// The same rule the server uses.
export const phoneProblem = (value: string) =>
  /^01[3-9]\d{8}$/.test(value.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/[^\d]/g, "").replace(/^88(?=01)/, "")) ? "" : "১১ ডিজিটের মোবাইল নম্বর লেখো, যেমন 01712345678।";

export const areaName = (area?: Area | null) => (area ? [upazilaBn(area), districtBn(area.district)].filter(Boolean).join(", ") : "");
export const postTitle = (post: Pick<TuitionPost, "classLevel" | "subjects">) =>
  `${labelOf(TUITION_CLASSES, post.classLevel)}, ${labelsOf(TUITION_SUBJECTS, post.subjects)}`;
export const scheduleText = (post: Pick<TuitionPost, "daysPerWeek" | "time">) =>
  `সপ্তাহে ${bnNumber(post.daysPerWeek)} দিন, ${labelOf(TUITION_TIMES, post.time)}`;
export const placeText = (post: Pick<TuitionPost, "mode" | "area">) =>
  post.mode === "online" ? "অনলাইন, যেকোনো জায়গা থেকে" : `${areaName(post.area)}, ${labelOf(TUITION_MODES, post.mode)}`;
export const payText = (pay: number) => `মাসে ${taka(pay)}`;
export const experienceText = (years: number) => (years ? `${bnNumber(years)} বছর ধরে পড়াচ্ছে` : "নতুন টিউটর");

export const TutorFacts = ({ tutor }: { tutor: Tutor }) => (
  <>
    <p className="text-stone-700">
      {tutor.institution}, {tutor.department}, {tutor.level}
    </p>
    <p className="text-stone-600">
      {experienceText(tutor.experienceYears)}, {areaName(tutor.area)}
    </p>
    <p className="mt-1 text-stone-600">
      পড়ায়: {labelsOf(TUITION_SUBJECTS, tutor.subjects)} ({labelsOf(TUITION_CLASSES, tutor.classes)})
    </p>
    {tutor.about && <p className="mt-2 whitespace-pre-line break-words text-stone-700">{tutor.about}</p>}
  </>
);

// `error` shows under the question it belongs to, so nobody hunts for it.
export const Group = ({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) => (
  <fieldset className="min-w-0">
    <legend className="mb-2 text-lg font-semibold text-stone-900">{label}</legend>
    {children}
    <Problem text={error} />
    {hint && <p className="mt-2 text-base leading-relaxed text-stone-600">{hint}</p>}
  </fieldset>
);

export const Problem = ({ text }: { text?: string }) =>
  text ? (
    <p role="alert" data-problem className="mt-2 scroll-mt-40 text-base font-semibold text-red-700">
      {text}
    </p>
  ) : null;
// After a failed submit: bring the first unanswered question into view.
export const showFirstProblem = () =>
  setTimeout(() => document.querySelector("[data-problem]")?.scrollIntoView({ block: "center" }), 0);

type ChipOption = { value: string; bn: string };
export const OneChoice = ({ options, value, onChange }: { options: ChipOption[]; value: string; onChange: (value: string) => void }) => (
  <div className="flex flex-wrap gap-2">
    {options.map((o) => (
      <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)} className={chip(value === o.value)}>
        {o.bn}
      </button>
    ))}
  </div>
);
export const ManyChoices = ({ options, value, onChange }: { options: ChipOption[]; value: string[]; onChange: (value: string[]) => void }) => (
  <div className="flex flex-wrap gap-2">
    {options.map((o) => {
      const on = value.includes(o.value);
      return (
        <button key={o.value} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])} className={chip(on)}>
          {o.bn}
        </button>
      );
    })}
  </div>
);

export const Agree = ({ checked, onChange, children }: { checked: boolean; onChange: (checked: boolean) => void; children: ReactNode }) => (
  <label className="flex cursor-pointer items-start gap-3 text-base leading-relaxed text-stone-800">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-6 w-6 flex-shrink-0 accent-amber-500" />
    <span>{children}</span>
  </label>
);

export const MoneyWarning = () => (
  <p className="text-base leading-relaxed text-stone-700">
    <strong className="text-stone-900">কাউকে আগে টাকা দিও না।</strong> এখানে টিউশনি পেতে কোনো টাকা লাগে না। কেউ চাইলে রিপোর্ট করো।
  </p>
);
