import { useState } from "react";
import { BookOpen, Check, X } from "lucide-react";
import { toast } from "sonner";
import { btn, EmptyState, errorMessage, Field, formatDate, inputClass, Modal, money, PageHeader, Panel } from "../../../../components/dashboard/ui";
import { DataTable, Stacked, StatusTabs, TableColumn, TableFilters } from "../../../../components/dashboard/table";
import { pageQuery, useTableState } from "../../../../components/dashboard/useTableState";
import { AdminRequest, REQUEST_KINDS, RequestStatus, useGetAdminBookRequestsQuery, useReviewBookRequestMutation } from "../../../../redux/features/bookRequest/bookRequestApi";
import { labelOf } from "../../../../redux/features/tuition/tuitionApi";

// Check each "বই চাই" post before students see it.
const TABS: { value: RequestStatus; label: string }[] = [
  { value: "pending", label: "Waiting for you" },
  { value: "published", label: "Published" },
  { value: "rejected", label: "Rejected" },
  { value: "closed", label: "Closed" },
];

const BookRequestAdmin = () => {
  const table = useTableState({ sort: "createdAt", dir: "asc", filters: { status: "pending", kind: "" } });
  const { q, filters } = table;
  const tab = TABS.find((t) => t.value === filters.status)?.value ?? "pending";
  const { data, isLoading, isFetching, isError, refetch } = useGetAdminBookRequestsQuery({ ...pageQuery(table), q, status: tab, kind: filters.kind }, { refetchOnMountOrArgChange: true });
  const [review, { isLoading: saving }] = useReviewBookRequestMutation();
  const [rejecting, setRejecting] = useState<AdminRequest | null>(null);
  const [reason, setReason] = useState("");

  const decide = async (r: AdminRequest, status: "published" | "rejected", rejectReason?: string) => {
    try {
      await review({ id: r._id, status, ...(rejectReason && { rejectReason }) }).unwrap();
      toast.success(status === "published" ? "Published" : "Rejected");
      setRejecting(null);
      setReason("");
    } catch (error) {
      toast.error(errorMessage(error, "Could not save"));
    }
  };

  const place = (r: AdminRequest) => [r.area.upazila, r.area.district].filter(Boolean).join(", ");
  const book = (r: AdminRequest) => <Stacked title={r.title} sub={[r.author, labelOf(REQUEST_KINDS, r.kind, "en")].filter(Boolean).join(", ")} />;
  const actions = (r: AdminRequest) =>
    r.status === "closed" ? null : (
      <div className="flex justify-end gap-2">
        {r.status !== "published" && (
          <button type="button" disabled={saving} onClick={() => decide(r, "published")} aria-label={`Publish ${r.title}`} className={btn.primary}><Check size={16} aria-hidden="true" /> Publish</button>
        )}
        {r.status !== "rejected" && (
          <button type="button" disabled={saving} onClick={() => setRejecting(r)} aria-label={`${r.status === "pending" ? "Reject" : "Take down"} ${r.title}`} className={btn.secondary}><X size={16} aria-hidden="true" /> {r.status === "pending" ? "Reject" : "Take down"}</button>
        )}
      </div>
    );

  const columns: TableColumn<AdminRequest>[] = [
    { header: "Book", sort: "title", cell: book },
    { header: "Asked by", from: "xl", cell: (r) => <Stacked title={r.user?.name ?? "Deleted account"} sub={place(r)} /> },
    { header: "Up to", sort: "maxPrice", kind: "number", align: "right", cell: (r) => <span className="font-semibold tabular-nums text-stone-900">{money(r.maxPrice)}</span> },
    { header: "People", sort: "people", kind: "number", align: "right", from: "xl", cell: (r) => <span className="tabular-nums">{r.people}</span> },
    ...(tab === "pending" ? [] : [{ header: "Books found", kind: "number" as const, align: "right" as const, cell: (r: AdminRequest) => <span className="tabular-nums">{r.found}</span> }]),
    ...(tab === "rejected" ? [{ header: "Reason", cell: (r: AdminRequest) => r.rejectReason ?? "" }] : []),
    { header: "Sent", sort: "createdAt", kind: "date", cell: (r) => <span className="whitespace-nowrap">{formatDate(r.createdAt)}</span> },
    ...(tab === "closed" ? [] : [{ header: "Actions", align: "right" as const, cell: actions }]),
  ];

  return (
    <div>
      <PageHeader title="Book requests" desc="Check each post before students see it. Everyone who needs the book gets an email when one is listed." />
      <Panel flush>
        <StatusTabs
          label="Which list"
          value={tab}
          onChange={(status) => table.set({ status, sort: "createdAt", dir: status === "pending" ? "asc" : "desc" })}
          tabs={TABS.map((t) => ({ ...t, count: data?.data.counts[t.value] }))}
        />
        <TableFilters state={table} search="Book, author or area" filters={[{ key: "kind", label: "Type", options: [{ value: "", label: "Any type" }, ...REQUEST_KINDS.map((k) => ({ value: k.value, label: k.en }))] }]} />
        <DataTable
          label="Book requests"
          state={table}
          rows={data?.data.data ?? []}
          total={data?.data.meta.total ?? 0}
          columns={columns}
          rowKey={(r) => r._id}
          loading={isLoading}
          updating={isFetching}
          error={isError}
          onRetry={refetch}
          empty={<EmptyState icon={BookOpen} title={table.isFiltered ? "No match" : "Nothing here"} desc={table.isFiltered ? "Try another search or filter." : undefined} />}
          card={(r) => (
            <div className="space-y-2">
              {book(r)}
              <p className="text-base text-stone-700">Up to {money(r.maxPrice)}, {place(r)}, {r.people} {r.people === 1 ? "person" : "people"}</p>
              {r.rejectReason && <p className="text-base text-stone-700">Reason: {r.rejectReason}</p>}
              <p className="text-sm text-stone-600">{r.user?.name ?? "Deleted account"}, sent {formatDate(r.createdAt)}</p>
              {actions(r)}
            </div>
          )}
        />
      </Panel>

      <Modal
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title="Why not?"
        footer={
          <>
            <button type="button" onClick={() => setRejecting(null)} className={btn.secondary}>Cancel</button>
            <button type="button" disabled={saving || !reason.trim()} onClick={() => rejecting && decide(rejecting, "rejected", reason.trim())} className={btn.danger}>Reject</button>
          </>
        }
      >
        <Field label="Reason" hint="The student will read this, so write it in Bangla.">
          <textarea rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="যেমন: বইয়ের পুরো নামটা লিখে আবার দাও" className={inputClass} />
        </Field>
      </Modal>
    </div>
  );
};

export default BookRequestAdmin;
