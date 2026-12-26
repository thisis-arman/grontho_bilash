import { focus, inputClass } from "../../components/ui/page";

// Class strings shared by the tool pages so inputs, cards and buttons look
// the same in every tool.

export const card = "rounded-2xl border border-stone-200 bg-white p-5 sm:p-6";

export const label = "mb-1.5 block text-base font-semibold text-stone-800";

export const input = inputClass;

export const hint = "mt-1.5 block text-base leading-relaxed text-stone-600";

export const primaryButton = `inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 text-base font-bold text-stone-950 transition-colors hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50 ${focus}`;

export const secondaryButton = `inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-5 text-base font-semibold text-stone-800 transition-colors hover:border-stone-900 disabled:cursor-not-allowed disabled:opacity-50 ${focus}`;

// Two-option switch (semester/year, 4.00/5.00, ...).
export const segment = (active: boolean) =>
  `min-h-11 flex-1 rounded-lg px-3 py-1.5 text-base font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-500 ${
    active ? "bg-stone-900 text-white" : "text-stone-700 hover:text-stone-950"
  }`;

export const segmentGroup = "flex gap-1 rounded-xl bg-stone-100 p-1";
