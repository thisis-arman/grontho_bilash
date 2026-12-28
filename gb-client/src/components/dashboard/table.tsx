import { ReactNode, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, X } from "lucide-react";
import { bnNumber } from "../../i18n/labels";
import { useDashLang } from "./lang";
import { btn, ErrorState, inputClass, LoadingRows, SearchInput } from "./ui";
import { PAGE_SIZES, SortDir, TableState } from "./useTableState";

/* One table for the whole dashboard: status tabs, a filter row, headings that
   sort, and a footer that says where you are. Below the md width each row
   becomes a card and sorting moves into a menu. */

const TEXT = {
  en: {
    sortBy: "Sort by",
    clear: "Clear filters",
    rows: "Rows",
    of: (from: number, to: number, total: number) => `${from} to ${to} of ${total}`,
    prev: "Previous page",
    next: "Next page",
    pages: "Pages",
    page: (n: number) => `Page ${n}`,
    select: "Select all on this page",
    selected: (n: number) => `${n} selected`,
    ways: { text: ["A to Z", "Z to A"], number: ["low to high", "high to low"], date: ["oldest first", "newest first"] },
  },
  bn: {
    sortBy: "সাজাও",
    clear: "ফিল্টার মুছো",
    rows: "এক পেজে",
    of: (from: number, to: number, total: number) => `${bnNumber(total)}টার মধ্যে ${bnNumber(from)} থেকে ${bnNumber(to)}`,
    prev: "আগের পেজ",
    next: "পরের পেজ",
    pages: "পেজ বদলাও",
    page: (n: number) => `পেজ ${bnNumber(n)}`,
    select: "এই পেজের সব বাছাই করো",
    selected: (n: number) => `${bnNumber(n)}টা বাছাই করা`,
    ways: { text: ["A থেকে Z", "Z থেকে A"], number: ["কম থেকে বেশি", "বেশি থেকে কম"], date: ["পুরনো আগে", "নতুন আগে"] },
  },
};

export interface TableColumn<T> {
  header: string;
  cell: (row: T) => ReactNode;
  align?: "right";
  // Name used for sorting. Leave out for columns that cannot be sorted.
  sort?: string;
  // What is being sorted, so the first click does the useful thing.
  kind?: "text" | "number" | "date";
  // Hidden on narrower screens, where the row would not fit.
  from?: "xl" | "2xl";
}

const FROM = { xl: "hidden xl:table-cell", "2xl": "hidden 2xl:table-cell" };
const firstDir = (kind: TableColumn<unknown>["kind"]): SortDir => (kind === "number" || kind === "date" ? "desc" : "asc");

// A bold line with a quieter one under it: the shape of most cells.
export const Stacked = ({ title, sub, to, className = "" }: { title: ReactNode; sub?: ReactNode; to?: string; className?: string }) => (
  <div className={`min-w-0 ${className}`}>
    {to ? (
      <Link to={to} className="break-words text-base font-semibold text-stone-900 hover:underline">
        {title}
      </Link>
    ) : (
      <p className="break-words text-base font-semibold text-stone-900">{title}</p>
    )}
    {sub && <p className="break-words text-sm text-stone-600">{sub}</p>}
  </div>
);

/* ── Above the table ────────────────────────────────────────────────────── */

export const StatusTabs = <V extends string>({
  value,
  onChange,
  tabs,
  label,
}: {
  value: V;
  onChange: (value: V) => void;
  tabs: readonly { value: V; label: string; count?: number }[];
  label: string;
}) => {
  const lang = useDashLang();
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-x-1 border-b border-stone-200 px-2 sm:px-3">
      {tabs.map((tab) => {
        const on = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(tab.value)}
            className={`-mb-px min-h-12 whitespace-nowrap border-b-2 px-2.5 text-base font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400 ${
              on ? "border-amber-500 text-stone-900" : "border-transparent text-stone-600 hover:text-stone-900"
            }`}
          >
            {tab.label}
            {tab.count !== undefined && <span className="ml-1.5 font-normal tabular-nums text-stone-600">{lang === "bn" ? bnNumber(tab.count) : tab.count}</span>}
          </button>
        );
      })}
    </div>
  );
};

export interface FilterDef {
  key: string;
  label: string;
  options: { value: string; label: string }[];
}

// Waits for a pause in typing before searching.
const SearchBox = ({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) => {
  const [text, setText] = useState(value);
  const sent = useRef(value);
  const send = useRef(onChange);
  send.current = onChange;

  // Changed from outside, such as by "Clear filters" or the Back button.
  useEffect(() => {
    if (value !== sent.current) {
      sent.current = value;
      setText(value);
    }
  }, [value]);

  useEffect(() => {
    const next = text.trim();
    if (next === sent.current) return;
    const id = setTimeout(() => {
      sent.current = next;
      send.current(next);
    }, 300);
    return () => clearTimeout(id);
  }, [text]);

  return <SearchInput value={text} onChange={setText} placeholder={placeholder} />;
};

export const TableFilters = ({
  state,
  search,
  filters = [],
}: {
  state: Pick<TableState, "q" | "filters" | "set" | "isFiltered" | "clear">;
  search?: string;
  filters?: FilterDef[];
}) => {
  const t = TEXT[useDashLang()];
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 p-3 sm:gap-3 sm:px-5">
      {search && (
        <div className="flex min-w-0 basis-full lg:flex-1 lg:basis-60">
          <SearchBox value={state.q} onChange={(q) => state.set({ q })} placeholder={search} />
        </div>
      )}
      {filters.map((f) => (
        <select
          key={f.key}
          value={state.filters[f.key]}
          onChange={(e) => state.set({ [f.key]: e.target.value })}
          aria-label={f.label}
          className={`${inputClass} min-w-0 flex-1 basis-36 cursor-pointer truncate pr-9 lg:w-auto lg:max-w-[13rem] lg:flex-none lg:basis-auto`}
        >
          {f.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ))}
      {state.isFiltered && (
        <button type="button" onClick={state.clear} className={`${btn.secondary} flex-shrink-0`}>
          <X size={16} aria-hidden="true" /> {t.clear}
        </button>
      )}
    </div>
  );
};

/* ── The table ──────────────────────────────────────────────────────────── */

// 1 … 4 5 6 … 12
const pagesToShow = (page: number, count: number) => {
  const wanted = [...new Set([1, page - 1, page, page + 1, count])].filter((n) => n >= 1 && n <= count).sort((a, b) => a - b);
  return wanted.flatMap((n, i) => (i && n - wanted[i - 1] > 1 ? [null, n] : [n]));
};

export const TableFooter = ({ state, page, total }: { state: Pick<TableState, "size" | "set">; page: number; total: number }) => {
  const lang = useDashLang();
  const t = TEXT[lang];
  const digits = (n: number) => (lang === "bn" ? bnNumber(n) : n);
  const count = Math.max(1, Math.ceil(total / state.size));
  const square = "inline-flex h-11 min-w-11 items-center justify-center rounded-lg px-2 text-base font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:pointer-events-none disabled:opacity-40";
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-stone-200 px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-base text-stone-600">
        <p aria-live="polite" className="tabular-nums">
          {t.of((page - 1) * state.size + 1, Math.min(total, page * state.size), total)}
        </p>
        {total > PAGE_SIZES[0] && (
          <label className="flex items-center gap-2">
            {t.rows}
            <select value={state.size} onChange={(e) => state.set({ size: e.target.value })} className="h-11 cursor-pointer rounded-lg border border-stone-300 bg-white py-0 pl-3 pr-8 text-base text-stone-900 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-200">
              {PAGE_SIZES.map((n) => (
                <option key={n} value={n}>
                  {digits(n)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {count > 1 && (
        <nav aria-label={t.pages} className="flex items-center gap-1">
          <button type="button" disabled={page <= 1} onClick={() => state.set({ page: page - 1 })} aria-label={t.prev} className={`${square} text-stone-700 hover:bg-stone-100`}>
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          {pagesToShow(page, count).map((n, i) =>
            n === null ? (
              <span key={`gap-${i}`} aria-hidden="true" className="hidden px-1 text-stone-500 sm:inline">
                …
              </span>
            ) : (
              <button
                key={n}
                type="button"
                onClick={() => state.set({ page: n })}
                aria-label={t.page(n)}
                aria-current={n === page ? "page" : undefined}
                className={`${square} ${n === page ? "bg-stone-200 text-stone-900" : "hidden text-stone-700 hover:bg-stone-100 sm:inline-flex"}`}
              >
                {digits(n)}
              </button>
            )
          )}
          <button type="button" disabled={page >= count} onClick={() => state.set({ page: page + 1 })} aria-label={t.next} className={`${square} text-stone-700 hover:bg-stone-100`}>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  );
};

interface TableProps<T> {
  // Read out by screen readers.
  label: string;
  state: Pick<TableState, "sort" | "dir" | "page" | "size" | "set">;
  // The rows of this page, already sorted.
  rows: T[];
  // How many rows there are on all pages.
  total: number;
  page?: number;
  columns: TableColumn<T>[];
  rowKey: (row: T) => string;
  // The same row as a card, for phones.
  card: (row: T) => ReactNode;
  empty: ReactNode;
  loading?: boolean;
  // Dims the rows while the next page is on its way.
  updating?: boolean;
  error?: boolean;
  onRetry?: () => void;
  selection?: { ids: string[]; onChange: (ids: string[]) => void; nameOf: (row: T) => string; actions: ReactNode };
}

const tick = "h-5 w-5 cursor-pointer rounded border-stone-400 text-amber-500 focus:ring-2 focus:ring-amber-400";

export function DataTable<T>({ label, state, rows, total, page = state.page, columns, rowKey, card, empty, loading, updating, error, onRetry, selection }: TableProps<T>) {
  const t = TEXT[useDashLang()];
  const { set } = state;
  // Approving the last rows can empty the page you are on.
  const lastPage = Math.max(1, Math.ceil(total / state.size));
  const past = !loading && !updating && !error && state.page > lastPage;
  useEffect(() => {
    if (past) set({ page: lastPage });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [past, lastPage]);

  if (loading) return <LoadingRows />;
  if (error) return <ErrorState onRetry={onRetry ?? (() => window.location.reload())} />;
  if (!rows.length) return past ? <LoadingRows /> : <>{empty}</>;

  const sortable = columns.filter((c) => c.sort);
  const ids = rows.map(rowKey);
  const allOn = !!selection && ids.every((id) => selection.ids.includes(id));
  const toggle = (id: string, on: boolean) => selection?.onChange(on ? [...selection.ids, id] : selection.ids.filter((x) => x !== id));

  return (
    <div className={`transition-opacity ${updating ? "opacity-60" : ""}`} aria-busy={updating || undefined}>
      {selection && (
        <div className="flex min-h-[4.25rem] flex-wrap items-center gap-2 border-b border-stone-200 bg-stone-50 px-4 py-2 sm:px-5">
          <label className="mr-auto flex min-h-11 cursor-pointer items-center gap-3 text-base text-stone-700">
            <input type="checkbox" checked={allOn} onChange={() => selection.onChange(allOn ? [] : ids)} className={tick} />
            {selection.ids.length ? t.selected(selection.ids.length) : t.select}
          </label>
          {selection.ids.length > 0 && selection.actions}
        </div>
      )}

      {sortable.length > 0 && (
        <label className="flex items-center gap-3 border-b border-stone-200 px-4 py-2 text-base text-stone-600 md:hidden">
          <span className="flex-shrink-0">{t.sortBy}</span>
          <select
            value={`${state.sort}:${state.dir}`}
            onChange={(e) => {
              const [sort, dir] = e.target.value.split(":");
              set({ sort, dir });
            }}
            className="h-11 min-w-0 flex-1 cursor-pointer truncate rounded-lg border-0 bg-transparent py-0 pl-1 pr-8 text-base font-semibold text-stone-900 focus:ring-2 focus:ring-amber-400"
          >
            {sortable.flatMap((c) =>
              (firstDir(c.kind) === "asc" ? (["asc", "desc"] as const) : (["desc", "asc"] as const)).map((dir) => (
                <option key={`${c.sort}:${dir}`} value={`${c.sort}:${dir}`}>
                  {c.header}, {t.ways[c.kind ?? "text"][dir === "asc" ? 0 : 1]}
                </option>
              ))
            )}
          </select>
        </label>
      )}

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-base">
          <caption className="sr-only">{label}</caption>
          <thead>
            <tr className="border-b border-stone-200 bg-stone-50">
              {selection && <th scope="col" className="w-12 py-3 pl-5"><span className="sr-only">{t.selected(selection.ids.length)}</span></th>}
              {columns.map((c) => {
                const on = !!c.sort && c.sort === state.sort;
                const Arrow = !on ? ChevronsUpDown : state.dir === "asc" ? ArrowUp : ArrowDown;
                const side = c.align === "right" ? "text-right" : "";
                return (
                  <th key={c.header} scope="col" aria-sort={on ? (state.dir === "asc" ? "ascending" : "descending") : undefined} className={`whitespace-nowrap font-semibold ${side} ${c.from ? FROM[c.from] : ""} ${c.sort ? "p-0" : "px-3 py-3 text-stone-600 xl:px-4"}`}>
                    {c.sort ? (
                      <button
                        type="button"
                        onClick={() => set(on ? { dir: state.dir === "asc" ? "desc" : "asc" } : { sort: c.sort!, dir: firstDir(c.kind) })}
                        className={`inline-flex min-h-12 items-center gap-1.5 px-3 transition-colors hover:text-stone-900 xl:px-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400 ${on ? "text-stone-900" : "text-stone-600"}`}
                      >
                        {c.header}
                        <Arrow size={15} aria-hidden="true" className={on ? "text-amber-700" : "text-stone-500"} />
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200">
            {rows.map((row) => {
              const id = rowKey(row);
              const picked = !!selection?.ids.includes(id);
              return (
                <tr key={id} className={`transition-colors ${picked ? "bg-amber-50" : "hover:bg-stone-50"}`}>
                  {selection && (
                    <td className="py-3 pl-5">
                      <input type="checkbox" checked={picked} onChange={(e) => toggle(id, e.target.checked)} aria-label={selection.nameOf(row)} className={tick} />
                    </td>
                  )}
                  {columns.map((c) => (
                    <td key={c.header} className={`px-3 py-3 align-middle xl:px-4 text-stone-700 ${c.align === "right" ? "text-right" : ""} ${c.from ? FROM[c.from] : ""}`}>
                      {c.cell(row)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-stone-200 md:hidden">
        {rows.map((row) => {
          const id = rowKey(row);
          return (
            <li key={id} className="flex items-start gap-3 p-4">
              {selection && <input type="checkbox" checked={selection.ids.includes(id)} onChange={(e) => toggle(id, e.target.checked)} aria-label={selection.nameOf(row)} className={`${tick} mt-1 flex-shrink-0`} />}
              <div className="min-w-0 flex-1">{card(row)}</div>
            </li>
          );
        })}
      </ul>

      <TableFooter state={state} page={page} total={total} />
    </div>
  );
}
