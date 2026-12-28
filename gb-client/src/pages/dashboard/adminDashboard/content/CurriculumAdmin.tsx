import { useMemo } from "react";
import { Link } from "react-router-dom";
import { DownloadCloud, ExternalLink, GraduationCap, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge, btn, EmptyState, errorMessage, formatDate, PageHeader, Panel } from "../../../../components/dashboard/ui";
import { DataTable, Stacked, StatusTabs, TableColumn, TableFilters } from "../../../../components/dashboard/table";
import { SortValue, timeOf, useSortedPage, useTableState } from "../../../../components/dashboard/useTableState";
import { Curriculum, useGetAdminCurriculaQuery, useImportNuHonoursMutation } from "../../../../redux/features/hub/hubApi";

const EMPTY: Curriculum[] = [];
const courseCount = (r: Curriculum) => r.years.reduce((sum, y) => sum + (y.courses?.length ?? 0), 0);
const yearText = (r: Curriculum) => r.years.map((y) => `Year ${y.year} (${y.courses?.length ?? 0})`).join(", ") || "No years yet";

const SORT: Record<string, (r: Curriculum) => SortValue> = {
  department: (r) => r.department,
  program: (r) => r.program,
  courses: courseCount,
  updatedAt: (r) => timeOf(r.updatedAt),
};

// Course catalogue admin: departments per program, with each year's courses.
const CurriculumAdmin = () => {
  const { data, isLoading, isError, refetch } = useGetAdminCurriculaQuery();
  const [importNu, { isLoading: importing }] = useImportNuHonoursMutation();
  const table = useTableState({ sort: "department", dir: "asc", size: 25, filters: { status: "all", program: "", year: "" } });
  const { q, filters } = table;
  const rows = data?.data ?? EMPTY;
  const programs = useMemo(() => [...new Set(rows.map((r) => r.program))].sort(), [rows]);

  const matching = useMemo(() => {
    const term = q.toLowerCase();
    return rows.filter(
      (r) =>
        (!filters.program || r.program === filters.program) &&
        // Departments still missing a year's course list.
        (!filters.year || !r.years.some((y) => y.year === Number(filters.year) && y.courses?.length)) &&
        (!term || `${r.program} ${r.department} ${r.departmentBn ?? ""}`.toLowerCase().includes(term))
    );
  }, [rows, q, filters.program, filters.year]);
  const isDraft = (r: Curriculum) => r.status === "draft";
  const visible = useMemo(() => (filters.status === "all" ? matching : matching.filter((r) => isDraft(r) === (filters.status === "draft"))), [matching, filters.status]);
  const { page, pageRows } = useSortedPage(visible, table, SORT);

  const runImport = async () => {
    try {
      const res = await importNu().unwrap();
      const { departmentsAdded, yearsAdded, codeChange } = res.data;
      const renumbered = codeChange?.renumbered ?? 0;
      toast.success(
        departmentsAdded || yearsAdded || renumbered
          ? `Imported ${departmentsAdded} departments and ${yearsAdded} year syllabi. Updated ${renumbered} 1st year course codes in ${codeChange?.departments ?? 0} departments.`
          : "Everything from the NU dataset is already here. Nothing was changed."
      );
    } catch (error) {
      toast.error(errorMessage(error, "Import failed"));
    }
  };

  const actions = (r: Curriculum) => (
    <div className="flex justify-end gap-1">
      <a href={`/courses/${r.slug}`} target="_blank" rel="noopener noreferrer" aria-label={`View ${r.department}`} className={btn.icon}>
        <ExternalLink size={16} aria-hidden="true" />
      </a>
      <Link to={`/admin/curriculum/${r._id}/edit`} aria-label={`Edit ${r.department}`} className={btn.icon}>
        <Pencil size={16} aria-hidden="true" />
      </Link>
    </div>
  );
  const badge = (r: Curriculum) => <Badge tone={isDraft(r) ? "stone" : "green"}>{isDraft(r) ? "Draft" : "Published"}</Badge>;
  const nameCell = (r: Curriculum) => <Stacked title={r.department} sub={r.departmentBn} to={`/admin/curriculum/${r._id}/edit`} />;

  const columns: TableColumn<Curriculum>[] = [
    { header: "Department", sort: "department", cell: nameCell },
    { header: "Program", sort: "program", cell: (r) => r.program },
    { header: "Courses in each year", from: "2xl", cell: (r) => yearText(r) },
    { header: "Courses", sort: "courses", kind: "number", align: "right", cell: (r) => <span className="tabular-nums">{courseCount(r)}</span> },
    { header: "Last edited", sort: "updatedAt", kind: "date", from: "xl", cell: (r) => <span className="whitespace-nowrap">{formatDate(r.updatedAt)}</span> },
    { header: "Status", from: "xl", cell: badge },
    { header: "Actions", align: "right", cell: actions },
  ];

  return (
    <div>
      <PageHeader
        title="Courses & syllabus"
        desc="Departments and their courses for each year. Students see these at /courses, and sellers pick a course when listing a book."
        action={
          <>
            <button type="button" onClick={runImport} disabled={importing} className={btn.secondary}>
              <DownloadCloud size={16} aria-hidden="true" /> {importing ? "Importing…" : "Import NU Honours 2024-25"}
            </button>
            <Link to="/admin/curriculum/new" className={btn.primary}>
              <Plus size={16} aria-hidden="true" /> New department
            </Link>
          </>
        }
      />

      <Panel flush>
        <StatusTabs
          label="Status"
          value={filters.status}
          onChange={(status) => table.set({ status })}
          tabs={[
            { value: "all", label: "All", count: matching.length },
            { value: "published", label: "Published", count: matching.filter((r) => !isDraft(r)).length },
            { value: "draft", label: "Drafts", count: matching.filter(isDraft).length },
          ]}
        />
        <TableFilters
          state={table}
          search="Program or department"
          filters={[
            { key: "program", label: "Program", options: [{ value: "", label: "Any program" }, ...programs.map((p) => ({ value: p, label: p }))] },
            { key: "year", label: "Missing courses", options: [{ value: "", label: "Any courses" }, ...[1, 2, 3, 4].map((y) => ({ value: String(y), label: `Missing year ${y}` }))] },
          ]}
        />
        <DataTable
          label="Courses and syllabus"
          state={table}
          rows={pageRows}
          total={visible.length}
          page={page}
          columns={columns}
          rowKey={(r) => r._id}
          loading={isLoading}
          error={isError}
          onRetry={refetch}
          empty={
            <EmptyState
              icon={GraduationCap}
              title={rows.length ? "No match" : "No departments yet"}
              desc={rows.length ? "Try another search or filter." : "Import the National University Honours catalogue, or add a department yourself."}
            />
          }
          card={(r) => (
            <div className="space-y-2">
              {nameCell(r)}
              <p className="text-sm text-stone-600">{r.program}. {yearText(r)}</p>
              <div className="flex items-center justify-between gap-2">
                {badge(r)}
                {actions(r)}
              </div>
            </div>
          )}
        />
      </Panel>
      <p className="mt-4 max-w-3xl text-base text-stone-600">
        “Import” adds National University Honours departments (new curriculum, session 2024-25) that are not here yet, and any missing years. It also applies NU's
        new 7-digit 1st year course codes (notice 6229); the old code is kept so old links still work. Nothing else you have edited is changed.
      </p>
    </div>
  );
};

export default CurriculumAdmin;
