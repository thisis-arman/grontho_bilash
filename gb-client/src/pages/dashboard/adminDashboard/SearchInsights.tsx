import { useMemo } from "react";
import { BellRing, SearchX, TrendingUp } from "lucide-react";
import { EmptyState, formatDate, PageHeader, Panel } from "../../../components/dashboard/ui";
import { DataTable, StatusTabs, TableColumn, TableFilters } from "../../../components/dashboard/table";
import { SortValue, timeOf, useSortedPage, useTableState } from "../../../components/dashboard/useTableState";
import { SearchInsights as Insights, useGetSearchInsightsQuery } from "../../../redux/features/hub/hubApi";

interface Row {
  id: string;
  text: string;
  times: number;
  found?: number;
  date: string;
}

const SORT: Record<string, (row: Row) => SortValue> = {
  text: (r) => r.text,
  times: (r) => r.times,
  found: (r) => r.found,
  date: (r) => timeOf(r.date),
};

const TABS = {
  missing: { label: "Not found", times: "Searches", date: "Last searched", icon: SearchX, empty: "Searches with no results will appear here." },
  waiting: { label: "Students waiting", times: "Students", date: "Waiting since", icon: BellRing, empty: "When a student taps “notify me”, the book shows up here." },
  top: { label: "Most searched", times: "Searches", date: "Last searched", icon: TrendingUp, empty: "Searches from the shop page will appear here." },
};
type Tab = keyof typeof TABS;

const rowsOf = (insights: Insights | undefined): Record<Tab, Row[]> => ({
  missing: (insights?.notFound ?? []).map((r) => ({ id: r._id, text: r.display, times: r.zeroCount, date: r.lastSearchedAt })),
  waiting: (insights?.openAlerts ?? []).map((r) => ({ id: r.query, text: r.query, times: r.people, date: r.since })),
  top: (insights?.top ?? []).map((r) => ({ id: r._id, text: r.display, times: r.count, found: r.lastResults, date: r.lastSearchedAt })),
});

// What students search for, and above all what they search for and don't
// find: the list of books worth sourcing next.
const SearchInsights = () => {
  const { data, isLoading, isError, refetch } = useGetSearchInsightsQuery(undefined, { refetchOnMountOrArgChange: 60 });
  const table = useTableState({ sort: "times", filters: { status: "missing" } });
  const tab: Tab = table.filters.status in TABS ? (table.filters.status as Tab) : "missing";
  const t = TABS[tab];
  const all = useMemo(() => rowsOf(data?.data), [data]);
  const rows = useMemo(() => all[tab].filter((r) => r.text.toLowerCase().includes(table.q.toLowerCase())), [all, tab, table.q]);
  const { page, pageRows } = useSortedPage(rows, table, SORT);

  const found = (r: Row) => (r.found ? <span className="tabular-nums">{r.found}</span> : <span className="font-semibold text-red-700">None</span>);
  const columns: TableColumn<Row>[] = [
    { header: tab === "waiting" ? "Book" : "Search", sort: "text", cell: (r) => <span className="break-words font-semibold text-stone-900">{r.text}</span> },
    { header: t.times, sort: "times", kind: "number", align: "right", cell: (r) => <span className="tabular-nums">{r.times}</span> },
    ...(tab === "top" ? [{ header: "Books found", sort: "found", kind: "number" as const, align: "right" as const, cell: found }] : []),
    { header: t.date, sort: "date", kind: "date", align: "right", cell: (r) => <span className="whitespace-nowrap">{formatDate(r.date)}</span> },
  ];

  return (
    <>
      <PageHeader title="Search insights" desc="Books students looked for. Get the ones they could not find first." />
      <Panel flush>
        <StatusTabs
          label="Which list"
          value={tab}
          onChange={(status) => table.set({ status, sort: "times", dir: "desc" })}
          tabs={(Object.keys(TABS) as Tab[]).map((value) => ({ value, label: TABS[value].label, count: data && all[value].length }))}
        />
        <TableFilters state={table} search="Search these words" />
        <DataTable
          label={t.label}
          state={table}
          rows={pageRows}
          total={rows.length}
          page={page}
          columns={columns}
          rowKey={(r) => r.id}
          loading={isLoading}
          error={isError}
          onRetry={refetch}
          empty={<EmptyState icon={t.icon} title={table.q ? "No match" : "Nothing yet"} desc={table.q ? "Try another word." : t.empty} />}
          card={(r) => (
            <div className="space-y-1">
              <p className="break-words font-semibold text-stone-900">{r.text}</p>
              <p className="text-base text-stone-600">
                {t.times}: {r.times}{tab === "top" && <>. Books found: {found(r)}</>}. {t.date}: {formatDate(r.date)}
              </p>
            </div>
          )}
        />
      </Panel>
    </>
  );
};

export default SearchInsights;
