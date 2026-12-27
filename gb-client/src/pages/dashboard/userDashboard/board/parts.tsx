import { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { backLink } from "../../../../components/ui/page";

export const FormPage = ({ title, desc, onBack, children }: { title: string; desc?: string; onBack?: () => void; children: ReactNode }) => (
  <div className="mx-auto max-w-2xl">
    {onBack && (
      <button type="button" onClick={onBack} className={`${backLink} mb-2`}>
        <ChevronLeft size={18} aria-hidden="true" /> আমার বোর্ড
      </button>
    )}
    <h1 className="font-display text-3xl font-bold leading-tight text-stone-900 sm:text-4xl">{title}</h1>
    {desc && <p className="mt-1 text-lg text-stone-600">{desc}</p>}
    <div className="mt-6">{children}</div>
  </div>
);

export const Switch = ({ label, desc, checked, onChange, disabled = false }: { label: string; desc: string; checked: boolean; onChange: (on: boolean) => void; disabled?: boolean }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className="flex w-full items-center gap-4 px-4 py-3.5 text-left transition-colors hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-500 disabled:opacity-50 sm:px-5"
  >
    <span className="min-w-0 flex-1">
      <span className="block text-lg font-semibold text-stone-900">{label}</span>
      <span className="block break-words text-base text-stone-600">{desc}</span>
    </span>
    <span aria-hidden="true" className={`relative h-8 w-14 flex-shrink-0 rounded-full transition-colors ${checked ? "bg-amber-500" : "bg-stone-300"}`}>
      <span className={`absolute left-1 top-1 h-6 w-6 rounded-full bg-[#fff] transition-transform motion-reduce:transition-none ${checked ? "translate-x-6" : ""}`} />
    </span>
  </button>
);

export const card = "divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white";
