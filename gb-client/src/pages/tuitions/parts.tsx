import type { ReactNode } from "react";
import { bnNumber, taka } from "../../i18n/labels";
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

export const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2";
export const chip = (active: boolean) =>
  `min-h-11 whitespace-nowrap rounded-xl border px-4 text-base font-semibold transition-colors ${focus} ${
    active ? "border-stone-900 bg-stone-900 text-white" : "border-stone-200 bg-white text-stone-700 hover:border-stone-400"
  }`;
export const control =
  "block h-11 w-full min-w-0 rounded-xl border border-stone-200 bg-white px-3 text-base text-stone-900 placeholder:text-stone-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-200";
export const primary = `inline-flex min-h-12 items-center justify-center rounded-xl bg-amber-400 px-6 text-base font-bold text-stone-950 transition-colors hover:bg-amber-300 disabled:opacity-50 ${focus}`;
export const secondary = `inline-flex min-h-12 items-center justify-center rounded-xl border border-stone-300 bg-white px-5 text-base font-semibold text-stone-800 transition-colors hover:border-stone-500 disabled:opacity-50 ${focus}`;

// People type numbers in Bangla too.
export const toNumber = (value: string) => {
  const digits = value.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/[^\d]/g, "");
  return digits ? Number(digits) : NaN;
};

export const areaName = (area?: Area | null) => (area ? [upazilaBn(area), districtBn(area.district)].filter(Boolean).join(", ") : "");
export const postTitle = (post: Pick<TuitionPost, "classLevel" | "subjects">) =>
  `${labelOf(TUITION_CLASSES, post.classLevel)}, ${labelsOf(TUITION_SUBJECTS, post.subjects)}`;
export const scheduleText = (post: Pick<TuitionPost, "daysPerWeek" | "time">) =>
  `সপ্তাহে ${bnNumber(post.daysPerWeek)} দিন, ${labelOf(TUITION_TIMES, post.time)}`;
export const placeText = (post: Pick<TuitionPost, "mode" | "area">) =>
  post.mode === "online" ? "অনলাইন, যেকোনো জায়গা থেকে" : `${areaName(post.area)}, ${labelOf(TUITION_MODES, post.mode)}`;
export const payText = (pay: number) => `${taka(pay)} / মাস`;
export const experienceText = (years: number) => (years ? `${bnNumber(years)} বছর পড়ানোর অভিজ্ঞতা` : "নতুন টিউটর");

export const TutorFacts = ({ tutor }: { tutor: Tutor }) => (
  <>
    <p className="text-stone-700">
      {tutor.department}, {tutor.level}, {tutor.institution}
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

export const Group = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <fieldset className="min-w-0">
    <legend className="mb-2 text-base font-semibold text-stone-800">{label}</legend>
    {children}
    {hint && <p className="mt-1.5 text-sm text-stone-600">{hint}</p>}
  </fieldset>
);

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
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-5 w-5 flex-shrink-0 accent-amber-500" />
    <span>{children}</span>
  </label>
);

export const MoneyWarning = () => (
  <p className="rounded-xl bg-amber-50 px-4 py-3 leading-relaxed text-stone-800">
    <strong>আগে টাকা দিও না।</strong> টিউশনি পেতে গ্রন্থবিলাসে কোনো ফি লাগে না। কেউ টাকা চাইলে রিপোর্ট করো।
  </p>
);
