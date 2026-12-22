import { useEffect, useState } from "react";
import { BellRing, Check, ExternalLink, EyeOff, Pencil, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  btn,
  EmptyState,
  errorMessage,
  ErrorState,
  Field,
  formatDate,
  inputClass,
  LoadingRows,
  Modal,
  PageHeader,
  Pagination,
  Panel,
  SearchInput,
  SelectFilter,
  Toolbar,
} from "../../../../components/dashboard/ui";
import {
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
  n.audiences.length ? n.audiences.map((a) => NOTICE_AUDIENCES.find((x) => x.value === a)?.en).join(", ") : "Everyone";

type FormState = NoticeInput & { url: string; sourceName: string; noticeDate: string };
const emptyForm: FormState = { title: "", type: "other", audiences: [], deadline: null, url: "", sourceName: "", noticeDate: "" };

// One form for editing a collected notice and for adding one by hand.
const NoticeForm = ({ editing, sourceName, onClose }: { editing: Notice | null; sourceName: string; onClose: () => void }) => {
  const [form, setForm] = useState<FormState>(
    editing
      ? { ...emptyForm, title: editing.title, type: editing.type, audiences: editing.audiences, deadline: editing.deadline?.slice(0, 10) ?? null }
      : { ...emptyForm, sourceName }
  );
  const [update, { isLoading: updating }] = useUpdateNoticeMutation();
  const [add, { isLoading: adding }] = useAddNoticeMutation();
  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { url, sourceName: name, noticeDate, ...data } = form;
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
                  className="h-4 w-4 accent-amber-500"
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

const NoticeAdmin = () => {
  const [status, setStatus] = useState<NoticeStatus>("pending");
  const [source, setSource] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [form, setForm] = useState<{ editing: Notice | null; sourceName: string } | null>(null);

  useEffect(() => {
    const id = setTimeout(() => {
      setQ(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(id);
  }, [searchInput]);
  useEffect(() => setSelected([]), [status, source, q, page]);

  const { data, isLoading, isFetching, isError, refetch } = useGetAdminNoticesQuery({ status, source, q, page });
  const { data: sourceData } = useGetNoticeSourcesQuery();
  const [collect, { isLoading: collecting }] = useCollectNoticesMutation();
  const [setNoticeStatus, { isLoading: saving }] = useSetNoticeStatusMutation();

  const rows = data?.data.data ?? [];
  const meta = data?.data.meta;
  const counts = data?.data.counts;
  const sources = sourceData?.data.sources ?? [];

  // Approving the last page empties it: step back to one that has rows.
  useEffect(() => {
    if (meta && page > 1 && page > meta.totalPages) setPage(Math.max(1, meta.totalPages));
  }, [meta, page]);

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

  const allSelected = rows.length > 0 && rows.every((r) => selected.includes(r._id));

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

      <div className="mb-4 flex flex-wrap gap-x-1 border-b border-stone-200">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            aria-pressed={status === t.value}
            onClick={() => {
              setStatus(t.value);
              setPage(1);
            }}
            className={`min-h-11 whitespace-nowrap border-b-2 px-2 sm:px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400 ${
              status === t.value ? "border-amber-400 text-stone-900" : "border-transparent text-stone-500 hover:text-stone-900"
            }`}
          >
            {t.label} ({counts?.[t.value] ?? 0})
          </button>
        ))}
      </div>

      <Toolbar>
        <SearchInput value={searchInput} onChange={setSearchInput} placeholder="Search titles" />
        <SelectFilter
          value={source}
          onChange={(v) => {
            setSource(v);
            setPage(1);
          }}
          options={[{ value: "", label: "All sources" }, ...sources.map((s) => ({ value: s.key, label: s.name })), { value: "manual", label: "Added by hand" }]}
          label="Filter by source"
        />
      </Toolbar>

      <Panel flush className={isFetching && !isLoading ? "opacity-60 transition-opacity" : "transition-opacity"}>
        {isLoading ? (
          <LoadingRows />
        ) : isError ? (
          <ErrorState onRetry={refetch} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={BellRing}
            title={status === "pending" ? "Nothing is waiting" : "Nothing here"}
            desc={status === "pending" ? "New notices show up here after each check." : undefined}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 border-b border-stone-100 px-4 py-3 sm:px-5">
              <label className="mr-auto flex min-h-10 cursor-pointer items-center gap-3 text-sm text-stone-700">
                <input type="checkbox" checked={allSelected} onChange={() => setSelected(allSelected ? [] : rows.map((r) => r._id))} className="h-4 w-4 accent-amber-500" />
                {selected.length ? `${selected.length} selected` : "Select all on this page"}
              </label>
              {selected.length > 0 && (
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
              )}
            </div>
            <ul className="divide-y divide-stone-100">
              {rows.map((n) => (
                <li key={n._id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:px-5">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <input
                      type="checkbox"
                      checked={selected.includes(n._id)}
                      onChange={(e) => setSelected((s) => (e.target.checked ? [...s, n._id] : s.filter((id) => id !== n._id)))}
                      aria-label={`Select ${n.title}`}
                      className="mt-1 h-4 w-4 flex-shrink-0 accent-amber-500"
                    />
                    <div className="min-w-0">
                      <a href={n.url} target="_blank" rel="noopener noreferrer" className="break-words text-sm font-semibold text-stone-900 hover:underline">
                        {n.title} <ExternalLink size={13} aria-hidden="true" className="inline text-stone-400" />
                      </a>
                      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-stone-500">
                        <span>{formatDate(n.noticeDate)}</span>
                        <span>{n.sourceName}</span>
                        <span className="font-semibold text-stone-700">{noticeTypeLabel(n.type, "en")}</span>
                        <span>For: {audienceText(n)}</span>
                        {n.deadline && <span className="font-semibold text-amber-700">Last date: {formatDate(n.deadline)}</span>}
                        {n.autoHidden && <span>Hidden automatically (office notice)</span>}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-shrink-0 items-center justify-end gap-2">
                    <button type="button" onClick={() => setForm({ editing: n, sourceName: "" })} aria-label={`Edit ${n.title}`} className={btn.icon}>
                      <Pencil size={16} aria-hidden="true" />
                    </button>
                    {n.status !== "hidden" && (
                      <button type="button" disabled={saving} onClick={() => change([n._id], "hidden")} className={btn.secondary}>
                        <EyeOff size={16} aria-hidden="true" /> Hide
                      </button>
                    )}
                    {n.status !== "published" && (
                      <button type="button" disabled={saving} onClick={() => change([n._id], "published")} className={btn.primary}>
                        <Check size={16} aria-hidden="true" /> Publish
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Panel>
      {meta && <Pagination page={page} pageCount={meta.totalPages} onChange={setPage} />}

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
        <Panel title="Sources" flush>
          <p className="border-b border-stone-100 px-4 py-3 text-sm text-stone-500 sm:px-5">Last check: {time(sourceData?.data.lastRunAt ?? null)}</p>
          <ul className="divide-y divide-stone-100">
            {sources.map((s) => (
              <li key={s.key} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0 flex-1">
                  <a href={s.page} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-stone-900 hover:underline">
                    {s.name}
                  </a>
                  <p className="text-xs text-stone-500">
                    {s.lastError ? `${s.lastError}. Last worked: ${time(s.lastOkAt)}` : s.newestNoticeAt ? `Newest notice: ${formatDate(s.newestNoticeAt)}` : "Press “Fetch now”"}
                  </p>
                </div>
                <Badge tone={HEALTH[s.health].tone}>{HEALTH[s.health].label}</Badge>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Check these yourself" flush>
          <p className="border-b border-stone-100 px-4 py-3 text-sm text-stone-500 sm:px-5">These sites block automatic readers. Open the site, copy the notice link, then add it.</p>
          <ul className="divide-y divide-stone-100">
            {(sourceData?.data.manual ?? []).map((m) => (
              <li key={m.name} className="flex items-center gap-2 px-4 py-3 sm:px-5">
                <a href={m.page} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 text-sm font-semibold text-stone-900 hover:underline">
                  {m.name} <ExternalLink size={13} aria-hidden="true" className="inline text-stone-400" />
                </a>
                <button type="button" onClick={() => setForm({ editing: null, sourceName: m.name })} className={btn.secondary}>
                  Add
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      {form && <NoticeForm {...form} onClose={() => setForm(null)} />}
    </div>
  );
};

export default NoticeAdmin;
