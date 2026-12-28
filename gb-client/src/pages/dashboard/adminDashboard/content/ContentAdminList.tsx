import { ReactNode, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, FileText, Pencil, Plus, Trash2, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Badge, btn, ConfirmDialog, EmptyState, errorMessage, formatDate, PageHeader, Panel } from "../../../../components/dashboard/ui";
import { DataTable, Stacked, StatusTabs, TableColumn, TableFilters } from "../../../../components/dashboard/table";
import { pageQuery, useTableState } from "../../../../components/dashboard/useTableState";
import type { ContentStatus, PageMeta } from "../../../../redux/features/content/contentApi";

export interface ContentRow {
  _id: string;
  title: string;
  slug: string;
  status: ContentStatus;
  updatedAt?: string;
  views: number;
}

// Shared admin table for blog posts, suggestions, questions and book lists.
// The server does the sorting, searching and paging.
function ContentAdminList<T extends ContentRow>({
  title,
  description,
  newLabel,
  basePath,
  publicPath,
  icon,
  useList,
  useDelete,
  subtitle,
  extraAction,
  groupBy,
}: {
  title: string;
  description: string;
  newLabel: string;
  basePath: string; // e.g. /admin/blogs
  publicPath: string; // e.g. /blogs
  icon: LucideIcon;
  useList: (params: Record<string, string | number | undefined>) => {
    data?: { data: { data: T[]; counts?: Partial<Record<ContentStatus, number>>; meta: PageMeta } };
    isLoading: boolean;
    isFetching: boolean;
    isError: boolean;
    refetch: () => void;
  };
  useDelete: () => readonly [(id: string) => { unwrap: () => Promise<unknown> }, { isLoading: boolean }];
  subtitle: (row: T) => ReactNode;
  // Optional extra header button (e.g. an import).
  extraAction?: ReactNode;
  // The one extra filter: blog posts have a category, the rest a level.
  groupBy: { key: "category" | "level"; label: string; values: string[] };
}) {
  const table = useTableState({ sort: "updatedAt", filters: { status: "all", group: "" } });
  const { q, filters } = table;
  const [deleting, setDeleting] = useState<T | null>(null);

  const { data, isLoading, isFetching, isError, refetch } = useList({
    ...pageQuery(table),
    search: q,
    status: filters.status === "all" ? "" : filters.status,
    [groupBy.key]: filters.group,
  });
  const [remove, { isLoading: isDeleting }] = useDelete();

  const rows = data?.data.data ?? [];
  const meta = data?.data.meta;
  const counts = data?.data.counts;
  const isFiltered = table.isFiltered || filters.status !== "all";

  const handleDelete = async () => {
    if (!deleting) return;
    try {
      await remove(deleting._id).unwrap();
      toast.success("Deleted");
      setDeleting(null);
    } catch (error) {
      toast.error(errorMessage(error, "Could not delete"));
    }
  };

  const actions = (row: T) => (
    <div className="flex justify-end gap-1">
      {row.status === "published" && (
        <a href={`${publicPath}/${row.slug}`} target="_blank" rel="noopener noreferrer" aria-label={`View ${row.title}`} className={btn.icon}>
          <ExternalLink size={16} aria-hidden="true" />
        </a>
      )}
      <Link to={`${basePath}/${row._id}/edit`} aria-label={`Edit ${row.title}`} className={btn.icon}>
        <Pencil size={16} aria-hidden="true" />
      </Link>
      <button
        type="button"
        onClick={() => setDeleting(row)}
        aria-label={`Delete ${row.title}`}
        className={`${btn.icon} hover:!bg-red-50 hover:!text-red-600`}
      >
        <Trash2 size={16} aria-hidden="true" />
      </button>
    </div>
  );

  const statusBadge = (row: T) => (
    <Badge tone={row.status === "published" ? "green" : "stone"}>{row.status === "published" ? "Published" : "Draft"}</Badge>
  );

  const titleCell = (row: T) => <Stacked title={row.title} sub={subtitle(row)} to={`${basePath}/${row._id}/edit`} className="md:max-w-xl" />;

  const columns: TableColumn<T>[] = [
    { header: "Title", sort: "title", cell: titleCell },
    { header: "Status", cell: statusBadge },
    { header: "Views", sort: "views", kind: "number", align: "right", cell: (row) => <span className="tabular-nums">{row.views ?? 0}</span> },
    { header: "Last edited", sort: "updatedAt", kind: "date", from: "xl", cell: (row) => <span className="whitespace-nowrap">{formatDate(row.updatedAt)}</span> },
    { header: "Actions", align: "right", cell: actions },
  ];

  return (
    <>
      <PageHeader
        title={title}
        desc={description}
        action={
          <>
            {extraAction}
            <Link to={`${basePath}/new`} className={btn.primary}>
              <Plus size={16} aria-hidden="true" /> {newLabel}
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
            { value: "all", label: "All", count: counts && (counts.published ?? 0) + (counts.draft ?? 0) },
            { value: "published", label: "Published", count: counts && (counts.published ?? 0) },
            { value: "draft", label: "Drafts", count: counts && (counts.draft ?? 0) },
          ]}
        />
        <TableFilters
          state={table}
          search="Search titles"
          filters={[{ key: "group", label: groupBy.label, options: [{ value: "", label: `Any ${groupBy.label.toLowerCase()}` }, ...groupBy.values.map((v) => ({ value: v, label: v }))] }]}
        />
        <DataTable
          label={title}
          state={table}
          rows={rows}
          total={meta?.total ?? 0}
          columns={columns}
          rowKey={(row) => row._id}
          loading={isLoading}
          updating={isFetching}
          error={isError}
          onRetry={refetch}
          empty={
            <EmptyState
              icon={isFiltered ? FileText : icon}
              title={isFiltered ? "Nothing matches" : "Nothing here yet"}
              desc={isFiltered ? "Try another search or filter." : "Create the first one to get started."}
              action={
                isFiltered ? undefined : (
                  <Link to={`${basePath}/new`} className={btn.primary}>
                    <Plus size={16} aria-hidden="true" /> {newLabel}
                  </Link>
                )
              }
            />
          }
          card={(row) => (
            <div className="space-y-2">
              {titleCell(row)}
              <p className="text-sm text-stone-600">
                Edited {formatDate(row.updatedAt)}, {row.views ?? 0} views
              </p>
              <div className="flex items-center justify-between gap-2">
                {statusBadge(row)}
                {actions(row)}
              </div>
            </div>
          )}
        />
      </Panel>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        loading={isDeleting}
        title="Delete this?"
        desc={`"${deleting?.title ?? ""}" will be removed from the site. This cannot be undone from the dashboard.`}
        confirmLabel="Delete"
      />
    </>
  );
}

export default ContentAdminList;
