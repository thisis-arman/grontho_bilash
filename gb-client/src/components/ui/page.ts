// Classes shared by the redesigned pages, so headings, chips and links look
// the same everywhere.
export const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2";
export const container = "mx-auto w-full max-w-6xl px-4 sm:px-6";
export const pageTitle = "break-words font-display text-4xl font-extrabold leading-tight text-stone-900 sm:text-5xl";
export const sectionTitle = "break-words font-display text-2xl font-bold leading-snug text-stone-900 sm:text-3xl";
export const textLink = `inline-flex min-h-11 items-center rounded text-base font-semibold text-stone-900 underline decoration-amber-500 decoration-2 underline-offset-4 hover:decoration-stone-900 ${focus}`;
export const backLink = `inline-flex min-h-11 items-center gap-1 rounded text-base font-semibold text-stone-700 hover:text-stone-900 hover:underline ${focus}`;
export const inputClass =
  "block h-12 w-full rounded-xl border border-stone-300 bg-white px-3.5 text-base text-stone-900 placeholder:text-stone-500 transition-colors focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-200";
export const chip = (active: boolean) =>
  `inline-flex min-h-11 flex-shrink-0 items-center whitespace-nowrap rounded-xl border px-4 text-base font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stone-900 ${
    active ? "border-amber-400 bg-amber-400 text-stone-900" : "border-stone-300 bg-white text-stone-800 hover:border-stone-900"
  }`;
// A row of chips that slides sideways on phones and wraps on wider screens.
export const chipRow = "-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0";
