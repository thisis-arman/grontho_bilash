import { useState } from "react";
import { Check, LibraryBig, Pencil, X } from "lucide-react";
import { toast } from "sonner";
import { btn, EmptyState, errorMessage, Field, formatDate, inputClass, Modal, PageHeader, Panel } from "../../../../components/dashboard/ui";
import { DataTable, Stacked, StatusTabs, TableColumn, TableFilters } from "../../../../components/dashboard/table";
import { pageQuery, useTableState } from "../../../../components/dashboard/useTableState";
import { AdminShelfBook, ShelfBookStatus, useGetAdminShelfBooksQuery, useReviewShelfBookMutation } from "../../../../redux/features/shelfBook/shelfBookApi";
import { GENRES, Genre, genreOf } from "../../../bookshelf/catalog";

// Books visitors typed in because the bookshelf list did not have them.
const TABS: { value: ShelfBookStatus; label: string }[] = [
  { value: "pending", label: "Waiting for you" },
  { value: "published", label: "In the list" },
  { value: "rejected", label: "Rejected" },
];

const ShelfBookAdmin = () => {
  const table = useTableState({ sort: "times", dir: "desc", filters: { status: "pending", genre: "" } });
  const { q, filters } = table;
  const tab = TABS.find((t) => t.value === filters.status)?.value ?? "pending";
  const { data, isLoading, isFetching, isError, refetch } = useGetAdminShelfBooksQuery({ ...pageQuery(table), q, status: tab, genre: filters.genre }, { refetchOnMountOrArgChange: true });
  const [review, { isLoading: saving }] = useReviewShelfBookMutation();
  const [editing, setEditing] = useState<AdminShelfBook | null>(null);

  const save = async ({ _id, title, author, genre }: AdminShelfBook, status: ShelfBookStatus) => {
    try {
      await review({ id: _id, title: title.trim(), author: author.trim(), genre, status }).unwrap();
      toast.success(status === "published" ? "Everyone can pick it now" : "Rejected");
      setEditing(null);
    } catch (error) {
      toast.error(errorMessage(error, "Could not save"));
    }
  };

  const book = (b: AdminShelfBook) => <Stacked title={b.title} sub={b.author} />;
  const actions = (b: AdminShelfBook) => (
    <div className="flex justify-end gap-2">
      {b.status !== "published" && <button type="button" disabled={saving} onClick={() => save(b, "published")} aria-label={`Approve ${b.title}`} className={btn.primary}><Check size={16} aria-hidden="true" /> Approve</button>}
      <button type="button" disabled={saving} onClick={() => setEditing(b)} aria-label={`Edit ${b.title}`} className={btn.secondary}><Pencil size={16} aria-hidden="true" /> Edit</button>
      {b.status !== "rejected" && <button type="button" disabled={saving} onClick={() => save(b, "rejected")} aria-label={`Reject ${b.title}`} className={btn.secondary}><X size={16} aria-hidden="true" /> Reject</button>}
    </div>
  );

  const columns: TableColumn<AdminShelfBook>[] = [
    { header: "Book", sort: "title", cell: book },
    { header: "Shelf", from: "xl", cell: (b) => genreOf(b.genre).en },
    { header: "Times added", sort: "times", kind: "number", align: "right", cell: (b) => <span className="tabular-nums">{b.times}</span> },
    { header: "First added", sort: "createdAt", kind: "date", from: "xl", cell: (b) => <span className="whitespace-nowrap">{formatDate(b.createdAt)}</span> },
    { header: "Actions", align: "right", cell: actions },
  ];

  return (
    <div>
      <PageHeader title="Bookshelf books" desc="Visitors added these because our list did not have them. Approve a book and everyone can pick it." />
      <Panel flush>
        <StatusTabs label="Which list" value={tab} onChange={(status) => table.set({ status, sort: "times", dir: "desc" })} tabs={TABS.map((t) => ({ ...t, count: data?.data.counts[t.value] }))} />
        <TableFilters state={table} search="Book or author" filters={[{ key: "genre", label: "Shelf", options: [{ value: "", label: "Any shelf" }, ...GENRES.map((g) => ({ value: g.value, label: g.en }))] }]} />
        <DataTable
          label="Bookshelf books"
          state={table}
          rows={data?.data.data ?? []}
          total={data?.data.meta.total ?? 0}
          columns={columns}
          rowKey={(b) => b._id}
          loading={isLoading}
          updating={isFetching}
          error={isError}
          onRetry={refetch}
          empty={<EmptyState icon={LibraryBig} title={table.isFiltered ? "No match" : "Nothing here"} desc={table.isFiltered ? "Try another search or filter." : undefined} />}
          card={(b) => (
            <div className="space-y-2">
              {book(b)}
              <p className="text-base text-stone-700">{genreOf(b.genre).en}, added {b.times} {b.times === 1 ? "time" : "times"}</p>
              {actions(b)}
            </div>
          )}
        />
      </Panel>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title="Edit book"
        footer={
          <>
            <button type="button" onClick={() => setEditing(null)} className={btn.secondary}>Cancel</button>
            <button type="button" disabled={saving || !editing?.title.trim() || (editing?.author.trim().length ?? 0) < 2} onClick={() => editing && save(editing, "published")} className={btn.primary}>Save and approve</button>
          </>
        }
      >
        {editing && (
          <div className="space-y-4">
            <Field label="Book name"><input value={editing.title} maxLength={120} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className={inputClass} /></Field>
            <Field label="Author"><input value={editing.author} maxLength={80} onChange={(e) => setEditing({ ...editing, author: e.target.value })} className={inputClass} /></Field>
            <Field label="Shelf">
              <select value={editing.genre} onChange={(e) => setEditing({ ...editing, genre: e.target.value as Genre })} className={inputClass}>
                {GENRES.map((g) => <option key={g.value} value={g.value}>{g.en}</option>)}
              </select>
            </Field>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ShelfBookAdmin;
