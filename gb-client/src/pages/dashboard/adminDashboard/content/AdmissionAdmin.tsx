import { useEffect, useMemo, useState } from "react";
import { Check, Download, ExternalLink, EyeOff, Pencil, School } from "lucide-react";
import { toast } from "sonner";
import { Badge, btn, EmptyState, errorMessage, Field, formatDate, inputClass, Modal, PageHeader, Panel } from "../../../../components/dashboard/ui";
import { DataTable, Stacked, StatusTabs, TableColumn, TableFilters } from "../../../../components/dashboard/table";
import { SortValue, timeOf, useSortedPage, useTableState } from "../../../../components/dashboard/useTableState";
import {
  AdmissionUnit,
  UnitDepartment,
  UnitInput,
  UnitStatus,
  useGetAdminAdmissionUnitsQuery,
  useImportAdmissionUnitsMutation,
  useSetAdmissionStatusMutation,
  useUpdateAdmissionUnitMutation,
} from "../../../../redux/features/admission/admissionApi";

// Check university admission rules against the circular, then publish them.

// The last date is stored as 23:59 in Dhaka, so read it back in Dhaka time.
const dhakaDay = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });

const departmentText = (d: UnitDepartment) =>
  [
    d.groups?.length ? `only ${d.groups.join(", ")}` : "",
    d.minTotal ? `SSC ${d.minSsc?.toFixed(2)}, HSC ${d.minHsc?.toFixed(2)}, total ${d.minTotal.toFixed(2)}` : "",
    ...(d.needs ?? []).map((n) => `${n.anyOf.join(" or ")} ${n.min.toFixed(2)}`),
    d.note ?? "",
  ]
    .filter(Boolean)
    .join("; ") || "no extra condition";

const EMPTY: AdmissionUnit[] = [];
const isLive = (u: AdmissionUnit) => u.status === "published";
const isOpen = (u: AdmissionUnit) => new Date(u.applyEnd).getTime() >= Date.now();
const lowest = (u: AdmissionUnit) => Math.min(...u.rules.map((r) => r.minTotal));

const SORT: Record<string, (u: AdmissionUnit) => SortValue> = {
  university: (u) => `${u.university} ${u.unit}`,
  gpa: lowest,
  applyEnd: (u) => timeOf(u.applyEnd),
  checkedAt: (u) => timeOf(u.checkedAt),
};

const ruleText = (r: AdmissionUnit["rules"][number]) =>
  `SSC ${r.minSsc.toFixed(2)}, HSC ${r.minHsc.toFixed(2)}, total ${r.minTotal.toFixed(2)}${(r.needs ?? []).map((n) => `, ${n.anyOf.join(" or ")} ${n.min.toFixed(2)}`).join("")}`;

// Everything the circular says, for checking against the original.
const UnitRules = ({ unit: u }: { unit: AdmissionUnit }) => (
  <div className="space-y-5 text-base text-stone-700">
    <dl className="divide-y divide-stone-200">
      {[
        ...u.rules.map((r) => [r.groups.join(", "), ruleText(r)]),
        ["SSC year", u.sscYears.join(", ") || "Any year"],
        ["HSC year", u.hscYears.join(", ") || "Any year"],
        ["Apply by", formatDate(u.applyEnd)],
        ["Exam", u.exam],
        ["Checked", formatDate(u.checkedAt)],
      ].map(([name, text]) => (
        <div key={name} className="py-2.5 sm:grid sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-4">
          <dt className="text-stone-600 first-letter:uppercase">{name}</dt>
          <dd className="font-semibold text-stone-900">{text}</dd>
        </div>
      ))}
    </dl>
    {u.departments.length > 0 && (
      <div>
        <h3 className="mb-2 font-semibold text-stone-900">Department conditions</h3>
        <ul className="list-disc space-y-1 pl-5">
          {u.departments.map((d) => (
            <li key={d.name}>
              {d.name}: {departmentText(d)}
            </li>
          ))}
        </ul>
      </div>
    )}
    <a href={u.circularUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-stone-900 underline">
      Official circular <ExternalLink size={15} aria-hidden="true" />
    </a>
  </div>
);

const UnitForm = ({ unit, onClose }: { unit: AdmissionUnit; onClose: () => void }) => {
  const [form, setForm] = useState<UnitInput>({
    applyEnd: dhakaDay(unit.applyEnd),
    exam: unit.exam,
    fee: unit.fee ?? null,
    rules: unit.rules.map(({ minSsc, minHsc, minTotal }) => ({ minSsc, minHsc, minTotal })),
  });
  const [update, { isLoading }] = useUpdateAdmissionUnitMutation();
  const setRule = (i: number, patch: Partial<UnitInput["rules"][number]>) =>
    setForm((f) => ({ ...f, rules: f.rules.map((r, n) => (n === i ? { ...r, ...patch } : r)) }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await update({ id: unit._id, data: form }).unwrap();
      toast.success("Saved");
      onClose();
    } catch (error) {
      toast.error(errorMessage(error, "Could not save"));
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`${unit.university}, ${unit.unit}`}
      wide
      footer={
        <>
          <button type="button" onClick={onClose} className={btn.secondary}>
            Cancel
          </button>
          <button type="submit" form="unit-form" disabled={isLoading} className={btn.primary}>
            {isLoading ? "Saving…" : "Save"}
          </button>
        </>
      }
    >
      <form id="unit-form" onSubmit={submit} className="space-y-5">
        {unit.rules.map((r, i) => (
          <fieldset key={r.groups.join()}>
            <legend className="mb-1.5 text-sm font-semibold capitalize text-stone-900">{r.groups.join(", ")}</legend>
            <div className="grid grid-cols-3 gap-3">
              {([["minSsc", "SSC", 5], ["minHsc", "HSC", 5], ["minTotal", "Total", 10]] as const).map(([key, text, max]) => (
                <Field key={key} label={text}>
                  <input required type="number" min={0} max={max} step="0.01" value={form.rules[i][key]} onChange={(e) => setRule(i, { [key]: Number(e.target.value) })} className={inputClass} />
                </Field>
              ))}
            </div>
          </fieldset>
        ))}
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Last date to apply">
            <input required type="date" value={form.applyEnd} onChange={(e) => setForm({ ...form, applyEnd: e.target.value })} className={inputClass} />
          </Field>
          <Field label="Exam date (in Bangla)">
            <input required value={form.exam} onChange={(e) => setForm({ ...form, exam: e.target.value })} className={inputClass} />
          </Field>
          <Field label="Fee (taka)">
            <input type="number" min={0} value={form.fee ?? ""} onChange={(e) => setForm({ ...form, fee: e.target.value ? Number(e.target.value) : null })} className={inputClass} />
          </Field>
        </div>
        <p className="text-sm text-stone-500">Saving marks this unit as checked today. A published unit changes for students straight away.</p>
      </form>
    </Modal>
  );
};

const AdmissionAdmin = () => {
  const { data, isLoading, isError, refetch } = useGetAdminAdmissionUnitsQuery();
  const [importUnits, { isLoading: importing }] = useImportAdmissionUnitsMutation();
  const [setStatus, { isLoading: saving }] = useSetAdmissionStatusMutation();
  const [editing, setEditing] = useState<AdmissionUnit | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const table = useTableState({ sort: "university", dir: "asc", size: 25, filters: { status: "all", university: "", open: "" } });
  const { q, filters } = table;
  const units = data?.data ?? EMPTY;
  const universities = useMemo(() => [...new Set(units.map((u) => u.university))].sort(), [units]);
  const viewing = units.find((u) => u._id === viewingId);

  const matching = useMemo(() => {
    const term = q.toLowerCase();
    return units.filter(
      (u) =>
        (!filters.university || u.university === filters.university) &&
        (!filters.open || isOpen(u) === (filters.open === "yes")) &&
        (!term || `${u.university} ${u.unit} ${u.covers}`.toLowerCase().includes(term))
    );
  }, [units, q, filters.university, filters.open]);
  const visible = useMemo(() => (filters.status === "all" ? matching : matching.filter((u) => isLive(u) === (filters.status === "published"))), [matching, filters.status]);
  const { page, pageRows } = useSortedPage(visible, table, SORT);
  // What was ticked may not be on screen any more.
  const view = pageRows.map((u) => u._id).join();
  useEffect(() => setSelected([]), [view]);

  const runImport = async () => {
    try {
      const { added } = (await importUnits().unwrap()).data;
      toast.success(added ? `${added} units added as drafts` : "Everything is already here");
    } catch (error) {
      toast.error(errorMessage(error, "Could not import"));
    }
  };
  const change = async (ids: string[], status: UnitStatus) => {
    try {
      await setStatus({ ids, status }).unwrap();
      setSelected([]);
      toast.success(status === "published" ? "Students can see it now" : "Hidden from students");
    } catch (error) {
      toast.error(errorMessage(error, "Could not update"));
    }
  };

  const actions = (u: AdmissionUnit) => (
    <div className="flex items-center justify-end gap-1">
      <button type="button" onClick={() => setEditing(u)} aria-label={`Edit ${u.university}, ${u.unit}`} title="Edit" className={btn.icon}>
        <Pencil size={16} aria-hidden="true" />
      </button>
      {isLive(u) ? (
        <button type="button" disabled={saving} onClick={() => change([u._id], "draft")} aria-label={`Hide ${u.university}, ${u.unit}`} title="Hide from students" className={btn.icon}>
          <EyeOff size={16} aria-hidden="true" />
        </button>
      ) : (
        <button type="button" disabled={saving} onClick={() => change([u._id], "published")} className={`${btn.primary} ml-1`}>
          <Check size={16} aria-hidden="true" /> Publish
        </button>
      )}
    </div>
  );
  const badge = (u: AdmissionUnit) => <Badge tone={isLive(u) ? "green" : "amber"}>{isLive(u) ? "Published" : "Draft"}</Badge>;
  const nameCell = (u: AdmissionUnit) => (
    <button type="button" onClick={() => setViewingId(u._id)} className="rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 [&_p:first-child]:hover:underline">
      <Stacked title={u.university} sub={u.unit} className="md:max-w-xs" />
    </button>
  );
  const gpa = (u: AdmissionUnit) => (
    <Stacked title={<span className="tabular-nums">{lowest(u).toFixed(2)}</span>} sub={[u.rules.length > 1 && `${u.rules.length} group rules`, u.departments.length > 0 && "department conditions"].filter(Boolean).join(", ")} />
  );
  const applyBy = (u: AdmissionUnit) => <span className={`whitespace-nowrap ${isOpen(u) ? "" : "text-stone-500"}`}>{formatDate(u.applyEnd)}{!isOpen(u) && " (over)"}</span>;

  const columns: TableColumn<AdmissionUnit>[] = [
    { header: "University", sort: "university", cell: nameCell },
    { header: "Lowest total GPA", sort: "gpa", kind: "number", from: "xl", cell: gpa },
    { header: "Apply by", sort: "applyEnd", kind: "date", cell: applyBy },
    { header: "Checked", sort: "checkedAt", kind: "date", from: "2xl", cell: (u) => <span className="whitespace-nowrap">{formatDate(u.checkedAt)}</span> },
    { header: "Status", cell: badge },
    { header: "Actions", align: "right", cell: actions },
  ];

  return (
    <div>
      <PageHeader
        title="Admission rules"
        desc="Compare each unit with its official circular, then publish. Students see only what you publish."
        action={
          <button type="button" onClick={runImport} disabled={importing} className={btn.primary}>
            <Download size={16} aria-hidden="true" /> {importing ? "Importing…" : "Import 2026-27"}
          </button>
        }
      />
      <Panel flush>
        <StatusTabs
          label="Status"
          value={filters.status}
          onChange={(status) => table.set({ status })}
          tabs={[
            { value: "all", label: "All", count: matching.length },
            { value: "draft", label: "Drafts", count: matching.filter((u) => !isLive(u)).length },
            { value: "published", label: "Published", count: matching.filter(isLive).length },
          ]}
        />
        <TableFilters
          state={table}
          search="University or unit"
          filters={[
            { key: "university", label: "University", options: [{ value: "", label: "Any university" }, ...universities.map((u) => ({ value: u, label: u }))] },
            { key: "open", label: "Applications", options: [{ value: "", label: "Open or over" }, { value: "yes", label: "Still open" }, { value: "no", label: "Applications over" }] },
          ]}
        />
        <DataTable
          label="Admission rules"
          state={table}
          rows={pageRows}
          total={visible.length}
          page={page}
          columns={columns}
          rowKey={(u) => u._id}
          loading={isLoading}
          error={isError}
          onRetry={refetch}
          selection={{
            ids: selected,
            onChange: setSelected,
            nameOf: (u) => `Select ${u.university}, ${u.unit}`,
            actions: (
              <>
                {filters.status !== "draft" && (
                  <button type="button" disabled={saving} onClick={() => change(selected, "draft")} className={btn.secondary}>
                    Hide
                  </button>
                )}
                {filters.status !== "published" && (
                  <button type="button" disabled={saving} onClick={() => change(selected, "published")} className={btn.primary}>
                    Publish
                  </button>
                )}
              </>
            ),
          }}
          empty={
            units.length ? (
              <EmptyState icon={School} title="No matching units" desc="Try another search or filter." />
            ) : (
              <EmptyState icon={School} title="No units yet" desc="Press “Import 2026-27” to add them as drafts." />
            )
          }
          card={(u) => (
            <div className="space-y-2">
              {nameCell(u)}
              <p className="text-sm text-stone-600">
                Total GPA from {lowest(u).toFixed(2)}. Apply by {applyBy(u)}
              </p>
              <div className="flex items-center justify-between gap-2">
                {badge(u)}
                {actions(u)}
              </div>
            </div>
          )}
        />
      </Panel>
      <Modal open={!!viewing} onClose={() => setViewingId(null)} title={viewing ? `${viewing.university}, ${viewing.unit}` : ""} wide>
        {viewing && <UnitRules unit={viewing} />}
      </Modal>
      {editing && <UnitForm unit={editing} onClose={() => setEditing(null)} />}
    </div>
  );
};

export default AdmissionAdmin;
