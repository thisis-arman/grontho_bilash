import { ReactNode, useEffect } from "react";
import { Search, X, type LucideIcon } from "lucide-react";
import { orderStatusLabel, paymentStatusLabel } from "../../i18n/labels";
import { useDashLang } from "./lang";

/* ── Formatting ─────────────────────────────────────────────────────────── */

const MONEY = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 });

export const money = (amount: number | undefined | null) => `৳${MONEY.format(amount ?? 0)}`;

export const formatDate = (value?: string | Date) =>
  value
    ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : "—";

// Same as formatDate, in Bangla: ১২ অক্টো, ২০২৬
export const formatDateBn = (value?: string | Date) =>
  value
    ? new Date(value).toLocaleDateString("bn-BD", { day: "numeric", month: "short", year: "numeric" })
    : "—";

// RTK Query error → message the API sent, or a fallback.
export const errorMessage = (error: unknown, fallback: string) =>
  (error as { data?: { message?: string } })?.data?.message || fallback;

/* ── Class strings ──────────────────────────────────────────────────────── */

const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-xl min-h-11 px-4 py-2.5 text-base font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50";

export const btn = {
  primary: `${btnBase} bg-amber-400 text-stone-950 hover:bg-amber-300`,
  secondary: `${btnBase} border border-stone-200 bg-white text-stone-700 hover:bg-stone-50`,
  danger: `${btnBase} bg-red-600 text-white hover:bg-red-700`,
  // Square icon-only button for row actions.
  icon: "inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:pointer-events-none disabled:opacity-40",
};

export const inputClass =
  "block min-h-12 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-500 transition-colors focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-200 disabled:bg-stone-50 disabled:text-stone-500";

/* ── Layout pieces ──────────────────────────────────────────────────────── */

export const PageHeader = ({
  title,
  desc,
  action,
}: {
  title: string;
  desc?: string;
  action?: ReactNode;
}) => (
  <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div className="min-w-0">
      <h1 className="font-display text-2xl font-bold text-stone-900 sm:text-3xl">{title}</h1>
      {desc && <p className="mt-1 text-base text-stone-500">{desc}</p>}
    </div>
    {action && <div className="flex flex-shrink-0 gap-2">{action}</div>}
  </header>
);

export const Panel = ({
  title,
  action,
  children,
  className = "",
  flush = false,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  // No inner padding (for tables and lists that run edge to edge).
  flush?: boolean;
}) => (
  <section className={`min-w-0 rounded-2xl border border-stone-200 bg-white ${className}`}>
    {(title || action) && (
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-stone-100 px-4 py-3.5 sm:px-5">
        {title && <h2 className="font-display text-base font-bold text-stone-900">{title}</h2>}
        {action}
      </div>
    )}
    <div className={flush ? "" : "p-4 sm:p-5"}>{children}</div>
  </section>
);

/* ── Status badges ──────────────────────────────────────────────────────── */

type Tone = "green" | "amber" | "red" | "blue" | "stone";

const TONES: Record<Tone, string> = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amber: "bg-amber-50 text-amber-700 ring-amber-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  blue: "bg-sky-50 text-sky-700 ring-sky-200",
  stone: "bg-stone-100 text-stone-600 ring-stone-200",
};

export const Badge = ({ tone = "stone", children }: { tone?: Tone; children: ReactNode }) => (
  <span
    className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-base font-semibold ring-1 ring-inset ${TONES[tone]}`}
  >
    {children}
  </span>
);

const ORDER_TONE: Record<string, Tone> = {
  pending: "amber",
  confirmed: "blue",
  shipped: "blue",
  delivered: "green",
  cancelled: "red",
};

const PAYMENT_TONE: Record<string, Tone> = {
  pending: "amber",
  "partially-paid": "blue",
  paid: "green",
  failed: "red",
};

// "partially-paid" → "Partially paid"
export const plainStatus = (status = "") => status.charAt(0).toUpperCase() + status.slice(1).replace("-", " ");

export const OrderStatusBadge = ({ status }: { status: string }) => {
  const lang = useDashLang();
  return <Badge tone={ORDER_TONE[status] ?? "stone"}>{lang === "en" ? plainStatus(status) : orderStatusLabel(status)}</Badge>;
};

export const PaymentStatusBadge = ({ status }: { status: string }) => {
  const lang = useDashLang();
  return <Badge tone={PAYMENT_TONE[status] ?? "stone"}>{lang === "en" ? (status === "pending" ? "Not paid yet" : plainStatus(status)) : paymentStatusLabel(status)}</Badge>;
};

/* ── States ─────────────────────────────────────────────────────────────── */

export const EmptyState = ({
  icon: Icon,
  title,
  desc,
  action,
}: {
  icon: LucideIcon;
  title: string;
  desc?: string;
  action?: ReactNode;
}) => (
  <div className="flex flex-col items-center px-4 py-12 text-center">
    <Icon size={28} aria-hidden="true" className="mb-3 text-stone-500" />
    <p className="font-display text-lg font-bold text-stone-900">{title}</p>
    {desc && <p className="mt-1 max-w-sm text-base text-stone-500">{desc}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const LoadingRows = ({ rows = 5 }: { rows?: number }) => (
  <div className="divide-y divide-stone-100" role="status" aria-busy="true" aria-label={useDashLang() === "en" ? "Loading" : "লোড হচ্ছে"}>
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="flex items-center gap-4 px-4 py-4 sm:px-5">
        <div className="h-10 w-10 flex-shrink-0 animate-pulse rounded-lg bg-stone-100" />
        <div className="flex-1 space-y-2">
          <div className="h-3 w-2/5 animate-pulse rounded bg-stone-100" />
          <div className="h-3 w-1/4 animate-pulse rounded bg-stone-100" />
        </div>
        <div className="h-6 w-16 animate-pulse rounded-full bg-stone-100" />
      </div>
    ))}
  </div>
);

export const ErrorState = ({ onRetry }: { onRetry: () => void }) => {
  const en = useDashLang() === "en";
  return (
    <div className="px-4 py-12 text-center">
      <p className="mb-4 text-base text-stone-600">{en ? "This did not load. Check your connection." : "লোড হলো না। নেট ঠিক আছে কিনা দেখো।"}</p>
      <button type="button" onClick={onRetry} className={btn.secondary}>
        {en ? "Try again" : "আবার চেষ্টা করো"}
      </button>
    </div>
  );
};

/* ── Inputs ─────────────────────────────────────────────────────────────── */

export const SearchInput = ({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) => (
  <div className="relative min-w-0 flex-1">
    <Search
      size={16}
      aria-hidden="true"
      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500"
    />
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className={`${inputClass} pl-10`}
    />
  </div>
);

export const Field = ({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) => (
  <label className="block">
    <span className="mb-1.5 block text-base font-semibold text-stone-700">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-base text-stone-500">{hint}</span>}
  </label>
);

/* ── Modal ──────────────────────────────────────────────────────────────── */

// Centered dialog on larger screens, bottom sheet on phones.
export const Modal = ({
  open,
  onClose,
  title,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) => {
  const lang = useDashLang();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl ${
          wide ? "sm:max-w-2xl" : "sm:max-w-md"
        }`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-stone-100 px-5 py-4">
          <h2 className="font-display text-lg font-bold text-stone-900">{title}</h2>
          <button type="button" onClick={onClose} aria-label={lang === "en" ? "Close" : "বন্ধ করো"} className={btn.icon}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {footer && (
          <div className="flex flex-col-reverse gap-2 border-t border-stone-100 px-5 py-4 sm:flex-row sm:justify-end">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export const ConfirmDialog = ({
  open,
  onClose,
  onConfirm,
  title,
  desc,
  confirmLabel,
  loading = false,
  danger = true,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  desc: string;
  confirmLabel: string;
  loading?: boolean;
  // Red button for things that remove or cancel something.
  danger?: boolean;
}) => {
  const en = useDashLang() === "en";
  return (
  <Modal
    open={open}
    onClose={onClose}
    title={title}
    footer={
      <>
        <button type="button" onClick={onClose} className={btn.secondary}>
          {en ? "Go back" : "ফিরে যাও"}
        </button>
        <button type="button" onClick={onConfirm} disabled={loading} className={danger ? btn.danger : btn.primary}>
          {loading ? (en ? "One moment…" : "একটু দাঁড়াও...") : confirmLabel}
        </button>
      </>
    }
  >
    <p className="text-base leading-relaxed text-stone-600">{desc}</p>
  </Modal>
  );
};
