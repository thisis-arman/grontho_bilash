import { useState } from "react";
import { Check, Download, ExternalLink, EyeOff, Pencil, School } from "lucide-react";
import { toast } from "sonner";
import { Badge, btn, EmptyState, errorMessage, ErrorState, Field, formatDate, inputClass, LoadingRows, Modal, PageHeader, Panel } from "../../../../components/dashboard/ui";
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
  const units = data?.data ?? [];
  const universities = [...new Set(units.map((u) => u.university))];

  const runImport = async () => {
    try {
      const { added } = (await importUnits().unwrap()).data;
      toast.success(added ? `${added} units added as drafts` : "Everything is already here");
    } catch (error) {
      toast.error(errorMessage(error, "Could not import"));
    }
  };
  const change = async (rows: AdmissionUnit[], status: UnitStatus) => {
    try {
      await setStatus({ ids: rows.map((r) => r._id), status }).unwrap();
      toast.success(status === "published" ? "Students can see it now" : "Hidden from students");
    } catch (error) {
      toast.error(errorMessage(error, "Could not update"));
    }
  };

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
      {isLoading ? (
        <Panel flush>
          <LoadingRows />
        </Panel>
      ) : isError ? (
        <Panel flush>
          <ErrorState onRetry={refetch} />
        </Panel>
      ) : !units.length ? (
        <Panel flush>
          <EmptyState icon={School} title="No units yet" desc="Press “Import 2026-27” to add them as drafts." />
        </Panel>
      ) : (
        <div className="space-y-6">
          {universities.map((name) => {
            const rows = units.filter((u) => u.university === name);
            const drafts = rows.filter((u) => u.status !== "published");
            return (
              <Panel key={name} title={name} flush>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-4 py-3 sm:px-5">
                  <a href={rows[0].circularUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-stone-900 underline">
                    Official circular <ExternalLink size={13} aria-hidden="true" className="inline" />
                  </a>
                  {drafts.length > 0 && (
                    <button type="button" disabled={saving} onClick={() => change(drafts, "published")} className={btn.primary}>
                      <Check size={16} aria-hidden="true" /> Publish all {drafts.length}
                    </button>
                  )}
                </div>
                <ul className="divide-y divide-stone-100">
                  {rows.map((u) => (
                    <li key={u._id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:px-5">
                      <div className="min-w-0 flex-1 text-sm">
                        <p className="font-semibold text-stone-900">
                          {u.unit} <Badge tone={u.status === "published" ? "green" : "amber"}>{u.status === "published" ? "Published" : "Draft"}</Badge>
                        </p>
                        {u.rules.map((r) => (
                          <p key={r.groups.join()} className="mt-0.5 text-stone-700">
                            <span className="capitalize">{r.groups.join(", ")}</span>: SSC {r.minSsc.toFixed(2)}, HSC {r.minHsc.toFixed(2)}, total {r.minTotal.toFixed(2)}
                            {r.needs?.map((n) => `, ${n.anyOf.join(" or ")} ${n.min.toFixed(2)}`)}
                          </p>
                        ))}
                        <p className="mt-0.5 text-xs text-stone-500">
                          Apply by {formatDate(u.applyEnd)}. SSC {u.sscYears.join(", ") || "any year"}. HSC {u.hscYears.join(", ")}. Checked {formatDate(u.checkedAt)}.
                        </p>
                        {u.departments.length > 0 && (
                          <details className="mt-1">
                            <summary className="cursor-pointer py-1 font-semibold text-stone-700">Conditions for {u.departments.length} department groups</summary>
                            <ul className="list-disc space-y-1 pl-5 text-stone-700">
                              {u.departments.map((d) => (
                                <li key={d.name}>
                                  {d.name}: {departmentText(d)}
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}
                      </div>
                      <div className="flex flex-shrink-0 items-center justify-end gap-2">
                        <button type="button" onClick={() => setEditing(u)} aria-label={`Edit ${u.unit}`} className={btn.icon}>
                          <Pencil size={16} aria-hidden="true" />
                        </button>
                        {u.status === "published" ? (
                          <button type="button" disabled={saving} onClick={() => change([u], "draft")} className={btn.secondary}>
                            <EyeOff size={16} aria-hidden="true" /> Hide
                          </button>
                        ) : (
                          <button type="button" disabled={saving} onClick={() => change([u], "published")} className={btn.primary}>
                            <Check size={16} aria-hidden="true" /> Publish
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </Panel>
            );
          })}
        </div>
      )}
      {editing && <UnitForm unit={editing} onClose={() => setEditing(null)} />}
    </div>
  );
};

export default AdmissionAdmin;
