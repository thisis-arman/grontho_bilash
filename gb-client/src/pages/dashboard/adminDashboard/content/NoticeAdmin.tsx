import { useEffect, useState } from "react";
import { BellRing, Check, ExternalLink, EyeOff, Pencil, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Badge, btn, EmptyState, errorMessage, ErrorState, Field, formatDate, inputClass, LoadingRows, Modal, PageHeader, Panel } from "../../../../components/dashboard/ui";
import { DataTable, Stacked, StatusTabs, TableColumn, TableFilters } from "../../../../components/dashboard/table";
import { pageQuery, useTableState } from "../../../../components/dashboard/useTableState";
import {
  JOB_EDUCATION,
  JOB_SECTORS,
  JobSector,
  Notice,
  NOTICE_AUDIENCES,
  NOTICE_TYPES,
  NoticeInput,
  NoticeSourceState,
  NoticeStatus,
  noticeTypeLabel,
  useAddNoticeMutation,
  useCollectNoticesMutation,
  useGetAdminNoticesQuery,
  useGetNoticeSourcesQuery,
  useSetNoticeStatusMutation,
  useUpdateNoticeMutation,
} from "../../../../redux/features/notice/noticeApi";

import JobDetailsFields, { cleanDetails, emptyDetails } from "./JobDetailsFields";

// Approve official notices before students see them.

const TABS: { value: NoticeStatus; label: string }[] = [
  { value: "pending", label: "Waiting for you" },
  { value: "published", label: "Published" },
  { value: "hidden", label: "Hidden" },
];

const HEALTH: Record<NoticeSourceState["health"], { tone: "green" | "amber" | "red" | "stone"; label: string }> = {
  ok: { tone: "green", label: "Working" },
  quiet: { tone: "amber", label: "Nothing new lately" },
  stopped: { tone: "red", label: "Stopped" },
  new: { tone: "stone", label: "Not checked yet" },
};

const time = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }) : "never";

const audienceText = (n: Notice) =>
  n.type === "job" ? "" : n.audiences.length ? n.audiences.map((a) => NOTICE_AUDIENCES.find((x) => x.value === a)?.en).join(", ") : "Everyone";

type FormStart = { editing: Notice | null; sourceName: string; sector?: JobSector };
type FormState = NoticeInput & { url: string; sourceName: string; noticeDate: string };
const emptyForm: FormState = { title: "", type: "other", audiences: [], deadline: null, url: "", sourceName: "", noticeDate: "" };

// One form for editing a collected notice and for adding one by hand.
const NoticeForm = ({ editing, sourceName, sector, onClose }: FormStart & { onClose: () => void }) => {
  const [form, setForm] = useState<FormState>(
    editing
      ? { ...emptyForm, title: editing.title, type: editing.type, audiences: editing.audiences, deadline: editing.deadline?.slice(0, 10) ?? null, sector: editing.sector ?? null, education: editing.education ?? [], posts: editing.posts ?? null, details: editing.details ?? null }
      : { ...emptyForm, sourceName, ...(sector && { sector, type: "job", audiences: ["job"] }) }
  );
  const [update, { isLoading: updating }] = useUpdateNoticeMutation();
  const [add, { isLoading: adding }] = useAddNoticeMutation();
  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));

  const isJob = form.type === "job";
  // Added up from the posts once each has a number.
  const counts = form.details?.positions.map((p) => p.posts ?? 0) ?? [];
  const total = isJob && counts.length && counts.every(Boolean) ? counts.reduce((a, b) => a + b, 0) : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { url, sourceName: name, noticeDate, ...data } = form;
    if (data.type === "job" && !data.audiences.includes("job")) data.audiences = [...data.audiences, "job"];
    if (isJob) data.details = cleanDetails(data.details);
    else delete data.details;
    try {
      if (editing) await update({ id: editing._id, data }).unwrap();
      else await add({ ...data, url, sourceName: name, noticeDate }).unwrap();
      toast.success(editing ? "Saved" : "Added to “Waiting for you”");
      onClose();
    } catch (error) {
      toast.error(errorMessage(error, "Could not save"));
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? "Edit notice" : "Add a notice"}
      wide
      footer={
        <>
          <button type="button" onClick={onClose} className={btn.secondary}>
            Cancel
          </button>
          <button type="submit" form="notice-form" disabled={updating || adding} className={btn.primary}>
            {updating || adding ? "Saving…" : "Save"}
          </button>
        </>
      }
    >
      <form id="notice-form" onSubmit={submit} className="space-y-4">
        {!editing && (
          <Field label="Official link" hint="The notice's page or PDF on the official site.">
            <input required type="url" value={form.url} onChange={(e) => set({ url: e.target.value })} placeholder="https://" className={inputClass} />
          </Field>
        )}
        <Field label="Title">
          <textarea required minLength={8} maxLength={600} rows={3} value={form.title} onChange={(e) => set({ title: e.target.value })} className={inputClass} />
        </Field>
        {!editing && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Published by">
              <input required value={form.sourceName} onChange={(e) => set({ sourceName: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Date on the notice">
              <input required type="date" value={form.noticeDate} onChange={(e) => set({ noticeDate: e.target.value })} className={inputClass} />
            </Field>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type">
            <select value={form.type} onChange={(e) => set({ type: e.target.value as NoticeInput["type"] })} className={inputClass}>
              {NOTICE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.en}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Last date (optional)" hint="Only if you have read it in the notice itself.">
            <input type="date" value={form.deadline ?? ""} onChange={(e) => set({ deadline: e.target.value || null })} className={inputClass} />
          </Field>
        </div>
        {(form.type === "job" || form.audiences.includes("job")) && (
          <div className="space-y-4 rounded-xl bg-stone-50 p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Employer">
                <select required value={form.sector ?? ""} onChange={(e) => set({ sector: (e.target.value || null) as JobSector | null })} className={inputClass}>
                  <option value="">Choose</option>
                  {JOB_SECTORS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.en}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Number of posts (optional)">
                <input
                  type="number"
                  min={1}
                  max={1000000}
                  value={total ?? form.posts ?? ""}
                  disabled={total !== null}
                  onChange={(e) => set({ posts: e.target.value ? Number(e.target.value) : null })}
                  className={inputClass}
                />
              </Field>
            </div>
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold text-stone-700">Education the posts ask for (optional)</legend>
              <div className="flex flex-wrap gap-x-5 gap-y-1">
                {JOB_EDUCATION.map((level) => (
                  <label key={level.value} className="flex min-h-10 cursor-pointer items-center gap-2 text-sm text-stone-700">
                    <input
                      type="checkbox"
                      checked={!!form.education?.includes(level.value)}
                      onChange={(e) =>
                        set({ education: e.target.checked ? [...(form.education ?? []), level.value] : form.education?.filter((x) => x !== level.value) })
                      }
                      className="h-5 w-5 accent-amber-500"
                    />
                    {level.en}
                  </label>
                ))}
              </div>
            </fieldset>
            {isJob && <JobDetailsFields value={form.details ?? emptyDetails} onChange={(details) => set({ details })} />}
          </div>
        )}
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-stone-700">Who is it for? Leave empty for everyone.</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            {NOTICE_AUDIENCES.map((a) => (
              <label key={a.value} className="flex min-h-10 cursor-pointer items-center gap-2 text-sm text-stone-700">
                <input
                  type="checkbox"
                  checked={form.audiences.includes(a.value)}
                  onChange={(e) =>
                    set({ audiences: e.target.checked ? [...form.audiences, a.value] : form.audiences.filter((x) => x !== a.value) })
                  }
                  className="h-5 w-5 accent-amber-500"
                />
                {a.en}
              </label>
            ))}
          </div>
        </fieldset>
      </form>
    </Modal>
  );
};

const columnsFor = (actions: (n: Notice) => React.ReactNode): TableColumn<Notice>[] => [
  { header: "Notice", sort: "title", cell: (n) => <NoticeTitle notice={n} /> },
  { header: "Type", sort: "type", from: "2xl", cell: (n) => <Stacked title={noticeTypeLabel(n.type, "en")} sub={audienceText(n)} className="max-w-[11rem]" /> },
  { header: "Date", sort: "noticeDate", kind: "date", from: "xl", cell: (n) => <span className="whitespace-nowrap">{formatDate(n.noticeDate)}</span> },
  { header: "Last date", sort: "deadline", kind: "date", cell: (n) => <LastDate notice={n} /> },
  { header: "Actions", align: "right", cell: actions },
];

const NoticeTitle = ({ notice: n }: { notice: Notice }) => (
  <div className="min-w-0 md:min-w-[14rem]">
    <a href={n.url} target="_blank" rel="noopener noreferrer" className="break-words text-base font-semibold text-stone-900 hover:underline">
      {n.title} <ExternalLink size={14} aria-hidden="true" className="inline text-stone-500" />
    </a>
    <p className="mt-0.5 text-sm text-stone-600">
      {n.sourceName}
      <span className="2xl:hidden">
        . {noticeTypeLabel(n.type, "en")}
        {audienceText(n) && `, for ${audienceText(n).replace("Everyone", "everyone")}`}
      </span>
      {n.sector && `, ${JOB_SECTORS.find((s) => s.value === n.sector)?.en}`}
      {n.autoHidden && ". Hidden automatically (office notice)"}
    </p>
  </div>
);

const LastDate = ({ notice: n }: { notice: Notice }) =>
  n.deadline ? (
    <span className="whitespace-nowrap font-semibold text-stone-900">{formatDate(n.deadline)}</span>
  ) : n.type === "job" ? (
    <span className="whitespace-nowrap font-semibold text-red-700">Add last date</span>
  ) : (
    <span className="text-stone-600">None</span>
  );

const NoticeAdmin = () => {
  const table = useTableState({ sort: "noticeDate", size: 25, filters: { status: "pending", source: "", type: "", audience: "" } });
  const { q, filters } = table;
  const onSources = filters.status === "sources";
  const status = (onSources ? "pending" : filters.status) as NoticeStatus;
  const [selected, setSelected] = useState<string[]>([]);
  const [form, setForm] = useState<FormStart | null>(null);

  const query = { ...pageQuery(table), status, source: filters.source, type: filters.type, audience: filters.audience, q };
  // What was ticked may not be on screen any more.
  const view = JSON.stringify(query);
  useEffect(() => setSelected([]), [view]);

  const { data, isLoading, isFetching, isError, refetch } = useGetAdminNoticesQuery(query);
  const { data: sourceData, isLoading: loadingSources, isError: sourcesFailed, refetch: refetchSources } = useGetNoticeSourcesQuery();
  const [collect, { isLoading: collecting }] = useCollectNoticesMutation();
  const [setNoticeStatus, { isLoading: saving }] = useSetNoticeStatusMutation();

  const rows = data?.data.data ?? [];
  const meta = data?.data.meta;
  const counts = data?.data.counts;
  const sources = sourceData?.data.sources ?? [];

  // Problems first: the list is long and most of it is fine.
  const order = { stopped: 0, new: 1, quiet: 2, ok: 3 };
  const sortedSources = [...sources].sort((a, b) => order[a.health] - order[b.health]);

  const fetchNow = async () => {
    try {
      const { ran, added, failed } = (await collect().unwrap()).data;
      if (!ran) toast.info("A check ran less than a minute ago. Try again shortly.");
      else {
        toast.success(added ? `${added} new notice${added === 1 ? "" : "s"} found` : "No new notices");
        if (failed.length) toast.warning(`Could not read: ${failed.join(", ")}`);
      }
    } catch (error) {
      toast.error(errorMessage(error, "Could not check the sites"));
    }
  };

  const change = async (ids: string[], to: NoticeStatus) => {
    try {
      const { changed } = (await setNoticeStatus({ ids, status: to }).unwrap()).data;
      setSelected((s) => s.filter((id) => !ids.includes(id)));
      const word = { published: "Published", hidden: "Hidden", pending: "Moved back" }[to];
      toast.success(changed === 1 ? word : `${word}: ${changed}`, {
        action: { label: "Undo", onClick: () => void setNoticeStatus({ ids, status }) },
      });
    } catch (error) {
      toast.error(errorMessage(error, "Could not update"));
    }
  };

  const actions = (n: Notice) => (
    <div className="flex items-center justify-end gap-1">
      <button type="button" onClick={() => setForm({ editing: n, sourceName: "" })} aria-label={`Edit ${n.title}`} title="Edit" className={btn.icon}>
        <Pencil size={16} aria-hidden="true" />
      </button>
      {n.status !== "hidden" && (
        <button type="button" disabled={saving} onClick={() => change([n._id], "hidden")} aria-label={`Hide ${n.title}`} title="Hide" className={btn.icon}>
          <EyeOff size={16} aria-hidden="true" />
        </button>
      )}
      {n.status !== "published" && (
        <button type="button" disabled={saving} onClick={() => change([n._id], "published")} className={`${btn.primary} ml-1`}>
          <Check size={16} aria-hidden="true" /> Publish
        </button>
      )}
    </div>
  );

  return (
    <div>
      <PageHeader
        title="Notices"
        desc="New notices from official sites wait here. Students see only what you publish."
        action={
          <>
            <button type="button" onClick={() => setForm({ editing: null, sourceName: "" })} className={btn.secondary}>
              <Plus size={16} aria-hidden="true" /> Add by hand
            </button>
            <button type="button" onClick={fetchNow} disabled={collecting} className={btn.primary}>
              <RefreshCw size={16} aria-hidden="true" className={collecting ? "animate-spin motion-reduce:animate-none" : ""} />
              {collecting ? "Checking sites…" : "Fetch now"}
            </button>
          </>
        }
      />

      <Panel flush>
        <StatusTabs
          label="Which notices"
          value={filters.status}
          onChange={(value) => table.set({ status: value })}
          tabs={[...TABS.map((t) => ({ ...t, count: counts?.[t.value] })), { value: "sources", label: "Sources", count: sourceData && sources.length }]}
        />
        {!onSources && (
          <>
            <TableFilters
              state={table}
              search="Search titles"
              filters={[
                { key: "type", label: "Type", options: [{ value: "", label: "Any type" }, ...NOTICE_TYPES.map((t) => ({ value: t.value, label: t.en }))] },
                { key: "audience", label: "Who it is for", options: [{ value: "", label: "For anyone" }, ...NOTICE_AUDIENCES.map((a) => ({ value: a.value, label: a.en }))] },
                { key: "source", label: "Source", options: [{ value: "", label: "Any source" }, ...sources.map((s) => ({ value: s.key, label: s.name })), { value: "manual", label: "Added by hand" }] },
              ]}
            />
            <DataTable
              label="Notices"
              state={table}
              rows={rows}
              total={meta?.total ?? 0}
              columns={columnsFor(actions)}
              rowKey={(n) => n._id}
              loading={isLoading}
              updating={isFetching}
              error={isError}
              onRetry={refetch}
              selection={{
                ids: selected,
                onChange: setSelected,
                nameOf: (n) => `Select ${n.title}`,
                actions: (
                  <>
                    {status !== "hidden" && (
                      <button type="button" disabled={saving} onClick={() => change(selected, "hidden")} className={btn.secondary}>
                        Hide
                      </button>
                    )}
                    {status !== "published" && (
                      <button type="button" disabled={saving} onClick={() => change(selected, "published")} className={btn.primary}>
                        Publish
                      </button>
                    )}
                  </>
                ),
              }}
              empty={
                <EmptyState
                  icon={BellRing}
                  title={table.isFiltered ? "No matching notices" : status === "pending" ? "Nothing is waiting" : "Nothing here"}
                  desc={table.isFiltered ? "Try another search or filter." : status === "pending" ? "New notices show up here after each check." : undefined}
                />
              }
              card={(n) => (
                <div className="space-y-2">
                  <NoticeTitle notice={n} />
                  <p className="text-sm text-stone-600">
                    {formatDate(n.noticeDate)}. Last date: <LastDate notice={n} />
                  </p>
                  {actions(n)}
                </div>
              )}
            />
          </>
        )}
        {onSources && (loadingSources ? <LoadingRows /> : sourcesFailed ? <ErrorState onRetry={refetchSources} /> : <p className="px-4 py-3 text-base text-stone-600 sm:px-5">Sites that need attention come first. Last check: {time(sourceData?.data.lastRunAt ?? null)}</p>)}
      </Panel>

      {onSources && sourceData && (
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
        <Panel title="Checked automatically" flush>
          <ul className="divide-y divide-stone-200">
            {sortedSources.map((s) => (
              <li key={s.key} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0 flex-1">
                  <a href={s.page} target="_blank" rel="noopener noreferrer" className="text-base font-semibold text-stone-900 hover:underline">
                    {s.name}
                  </a>
                  <p className="text-sm text-stone-600">
                    {s.lastError ? `${s.lastError}. Last worked: ${time(s.lastOkAt)}` : s.newestNoticeAt ? `Newest notice: ${formatDate(s.newestNoticeAt)}` : "Press “Fetch now”"}
                  </p>
                </div>
                <Badge tone={HEALTH[s.health].tone}>{HEALTH[s.health].label}</Badge>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Check these yourself" flush>
          <p className="border-b border-stone-200 px-4 py-3 text-base text-stone-600 sm:px-5">These sites block automatic readers or need permission first. Open the site, copy the official link, then add it.</p>
          <ul className="divide-y divide-stone-200">
            {(sourceData?.data.manual ?? []).map((m) => (
              <li key={m.name} className="flex items-center gap-2 px-4 py-3 sm:px-5">
                <a href={m.page} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 text-base font-semibold text-stone-900 hover:underline">
                  {m.name} <ExternalLink size={13} aria-hidden="true" className="inline text-stone-400" />
                </a>
                <button type="button" onClick={() => setForm({ editing: null, sourceName: m.sector ? "" : m.name, sector: m.sector })} className={btn.secondary}>
                  Add
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      )}

      {form && <NoticeForm {...form} onClose={() => setForm(null)} />}
    </div>
  );
};

export default NoticeAdmin;
