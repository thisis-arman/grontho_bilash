import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";

export type SortDir = "asc" | "desc";
export type SortValue = string | number | null | undefined;
export const PAGE_SIZES = [10, 25, 50, 100];

type Patch = Record<string, string | number>;

// What a table is showing (search, filters, sort, page) lives in the address
// bar, so Refresh, Back and a shared link all bring back the same view.
export function useTableState<F extends string = never>({
  sort: defaultSort,
  dir: defaultDir = "desc",
  size: defaultSize = 10,
  filters: defaults = {} as Record<F, string>,
  prefix = "",
}: {
  sort: string;
  dir?: SortDir;
  size?: number;
  filters?: Record<F, string>;
  // Needed only when one page has two tables.
  prefix?: string;
}) {
  const [params, setParams] = useSearchParams();
  const read = (key: string) => params.get(prefix + key);

  const sort = read("sort") || defaultSort;
  const rawDir = read("dir");
  const dir: SortDir = rawDir === "asc" || rawDir === "desc" ? rawDir : defaultDir;
  const rawSize = Number(read("size"));
  const size = PAGE_SIZES.includes(rawSize) ? rawSize : defaultSize;
  const page = Math.max(1, Math.floor(Number(read("page"))) || 1);
  const q = read("q") ?? "";
  const filters = Object.fromEntries((Object.keys(defaults) as F[]).map((key) => [key, read(key) ?? defaults[key]])) as Record<F, string>;

  const base: Patch = { sort: defaultSort, dir: defaultDir, size: defaultSize, page: 1, q: "", ...defaults };

  // Anything but turning a page goes back to page 1.
  const set = (patch: Patch) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries({ page: 1, ...patch })) {
          if (String(value) === String(base[key])) next.delete(prefix + key);
          else next.set(prefix + key, String(value));
        }
        return next;
      },
      { replace: true }
    );

  // `status` is the tab above the table, not one of the filters.
  const narrowed = (Object.keys(defaults) as F[]).filter((key) => key !== "status");
  const isFiltered = !!q || narrowed.some((key) => filters[key] !== defaults[key]);
  const clear = () => set({ q: "", ...Object.fromEntries(narrowed.map((key) => [key, defaults[key]])) });

  return { q, sort, dir, size, page, filters, set, isFiltered, clear };
}

export interface TableState {
  q: string;
  sort: string;
  dir: SortDir;
  size: number;
  page: number;
  filters: Record<string, string>;
  set: (patch: Patch) => void;
  isFiltered: boolean;
  clear: () => void;
}

const collator = new Intl.Collator(["en", "bn"], { numeric: true, sensitivity: "base" });

// Sorts and pages a list that arrived in one response. Empty values go last
// whichever way the column is sorted.
export function useSortedPage<T>(rows: T[], state: Pick<TableState, "sort" | "dir" | "page" | "size">, values: Record<string, (row: T) => SortValue>) {
  const { sort, dir, size } = state;
  const sorted = useMemo(() => {
    const value = Object.prototype.hasOwnProperty.call(values, sort) ? values[sort] : undefined;
    if (!value) return rows;
    const flip = dir === "asc" ? 1 : -1;
    const empty = (v: SortValue) => v === null || v === undefined || v === "" || Number.isNaN(v);
    return [...rows].sort((a, b) => {
      const x = value(a);
      const y = value(b);
      if (empty(x) || empty(y)) return Number(empty(x)) - Number(empty(y));
      return flip * (typeof x === "number" && typeof y === "number" ? x - y : collator.compare(String(x), String(y)));
    });
    // `values` is a constant map declared outside the component.
  }, [rows, sort, dir, values]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / size));
  const page = Math.min(state.page, pageCount);
  return { sorted, page, pageRows: useMemo(() => sorted.slice((page - 1) * size, page * size), [sorted, page, size]) };
}

export const timeOf = (value?: string | Date | null) => (value ? new Date(value).getTime() : null);

// "Newer than N days", for date filters. Empty means any date.
export const withinDays = (value: string | Date | undefined, days: string) => !days || (!!value && Date.now() - new Date(value).getTime() <= Number(days) * 86_400_000);

// What a server-sorted list is asked for.
export const pageQuery = (state: Pick<TableState, "page" | "size" | "sort" | "dir">) => ({ page: state.page, limit: state.size, sort: state.sort, dir: state.dir });
