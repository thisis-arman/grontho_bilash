import { useState } from "react";
import { Check, Presentation, X } from "lucide-react";
import { toast } from "sonner";
import { Badge, btn, EmptyState, errorMessage, Field, formatDate, inputClass, Modal, money, PageHeader, Panel } from "../../../../components/dashboard/ui";
import { DataTable, Stacked, StatusTabs, TableColumn, TableFilters } from "../../../../components/dashboard/table";
import { pageQuery, useTableState } from "../../../../components/dashboard/useTableState";
import {
  AdminPost,
  AdminTutor,
  labelOf,
  labelsOf,
  REPORT_REASONS,
  TUITION_CLASSES,
  TUITION_MODES,
  TUITION_SUBJECTS,
  TUITION_TIMES,
  TUTOR_PREFERENCES,
  useGetAdminTuitionsQuery,
  useGetAdminTutorsQuery,
  useReviewTuitionMutation,
  useReviewTutorMutation,
} from "../../../../redux/features/tuition/tuitionApi";

// Approve tuition posts, and tutors who want to be in the public list.

const TABS = [
  { value: "pending", label: "Waiting for you" },
  { value: "reported", label: "Reported" },
  { value: "published", label: "Published" },
  { value: "rejected", label: "Rejected" },
  { value: "closed", label: "Closed" },
  { value: "tutors", label: "Tutors waiting" },
  { value: "tutors-live", label: "Listed tutors" },
] as const;
type Rejecting = { kind: "post" | "tutor"; id: string };

const place = (area?: { district: string; upazila?: string } | null) => (area ? [area.upazila, area.district].filter(Boolean).join(", ") : "No area");

const Person = ({ person, contactNo }: { person: { name: string; email: string; contactNo: string; status: string } | null; contactNo: string }) => (
  <p className="break-words text-base text-stone-700">
    {person ? `${person.name}, ${person.email}` : "Deleted account"}. Phone given: {contactNo}
    {person && person.contactNo && !person.contactNo.endsWith(contactNo.slice(-10)) && ` (account phone: ${person.contactNo})`}
    {person?.status === "blocked" && <strong className="text-red-700"> Account blocked</strong>}
  </p>
);

const TuitionAdmin = () => {
  // Oldest first while something waits, so nobody is left behind.
  const table = useTableState({ sort: "createdAt", dir: "asc", filters: { status: "pending", classLevel: "" } });
  const { q, filters } = table;
  const tab = TABS.some((t) => t.value === filters.status) ? filters.status : "pending";
  const [openId, setOpenId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<Rejecting | null>(null);
  const [reason, setReason] = useState("");
  const onTutors = tab === "tutors" || tab === "tutors-live";
  const asked = { ...pageQuery(table), q };
  const posts = useGetAdminTuitionsQuery(
    onTutors ? { status: "pending", limit: 1 } : { ...asked, status: tab, classLevel: filters.classLevel },
    { refetchOnMountOrArgChange: true }
  );
  const tutors = useGetAdminTutorsQuery({ ...asked, status: tab === "tutors" ? "pending" : "published" }, { skip: !onTutors, refetchOnMountOrArgChange: true });
  const [reviewPost, { isLoading: savingPost }] = useReviewTuitionMutation();
  const [reviewTutor, { isLoading: savingTutor }] = useReviewTutorMutation();
  const saving = savingPost || savingTutor;
  const counts = posts.data?.data.counts;
  const openPost = onTutors ? undefined : posts.data?.data.data.find((p) => p._id === openId);
  const openTutor = onTutors ? tutors.data?.data.data.find((t) => t._id === openId) : undefined;

  const review = async (kind: "post" | "tutor", id: string, status: "published" | "rejected", rejectReason?: string) => {
    try {
      await (kind === "post" ? reviewPost : reviewTutor)({ id, status, ...(rejectReason && { rejectReason }) }).unwrap();
      toast.success(status === "published" ? "Published" : "Rejected");
      setRejecting(null);
      setReason("");
      setOpenId(null);
    } catch (error) {
      toast.error(errorMessage(error, "Could not save"));
    }
  };

  const buttons = (kind: "post" | "tutor", id: string, status: string, reported = false) => (
    <>
      {status !== "closed" && (status !== "published" || reported) && (
        <button type="button" disabled={saving} onClick={() => review(kind, id, "published")} className={btn.primary}>
          <Check size={16} aria-hidden="true" /> {reported && status === "published" ? "Keep, clear reports" : "Publish"}
        </button>
      )}
      {status !== "rejected" && (
        <button type="button" disabled={saving} onClick={() => {
            setOpenId(null);
            setRejecting({ kind, id });
          }} className={btn.secondary}>
          <X size={16} aria-hidden="true" /> {status === "pending" ? "Reject" : "Take down"}
        </button>
      )}
    </>
  );

  const openButton = (id: string, name: string) => (
    <button type="button" onClick={() => setOpenId(id)} aria-label={`Check ${name}`} className={btn.secondary}>
      Check
    </button>
  );
  const postTitle = (p: AdminPost) => `${labelOf(TUITION_CLASSES, p.classLevel, "en")}: ${labelsOf(TUITION_SUBJECTS, p.subjects, "en")}`;
  const postCell = (p: AdminPost) => <Stacked title={postTitle(p)} sub={`${labelOf(TUITION_MODES, p.mode, "en")}${p.area ? `, ${place(p.area)}` : ""}`} />;
  const reportBadge = (p: AdminPost) => (p.reports.length > 0 ? <Badge tone="red">{`${p.reports.length} report${p.reports.length > 1 ? "s" : ""}`}</Badge> : null);
  const tutorName = (t: AdminTutor) => t.user?.name ?? "Deleted account";
  const tutorCell = (t: AdminTutor) => <Stacked title={tutorName(t)} sub={place(t.area)} />;

  const postColumns: TableColumn<AdminPost>[] = [
    { header: "Post", cell: postCell },
    { header: "Posted by", from: "xl", cell: (p) => <Stacked title={p.poster?.name ?? "Deleted account"} sub={p.contactNo} /> },
    { header: "Pay", sort: "pay", kind: "number", align: "right", cell: (p) => <span className="font-semibold tabular-nums text-stone-900">{money(p.pay)}</span> },
    { header: "Days a week", sort: "daysPerWeek", kind: "number", align: "right", from: "xl", cell: (p) => <span className="tabular-nums">{p.daysPerWeek}</span> },
    { header: "Sent", sort: "createdAt", kind: "date", cell: (p) => <span className="whitespace-nowrap">{formatDate(p.createdAt)}</span> },
    ...(tab === "reported" ? [{ header: "Reports", cell: reportBadge }] : []),
    { header: "Actions", align: "right", cell: (p) => openButton(p._id, postTitle(p)) },
  ];
  const tutorColumns: TableColumn<AdminTutor>[] = [
    { header: "Tutor", cell: tutorCell },
    { header: "Studies", sort: "department", cell: (t) => <Stacked title={t.department} sub={`${t.level}, ${t.institution}`} /> },
    { header: "Teaches", from: "xl", cell: (t) => labelsOf(TUITION_SUBJECTS, t.subjects, "en") },
    { header: "Experience", sort: "experienceYears", kind: "number", align: "right", from: "xl", cell: (t) => <span className="whitespace-nowrap tabular-nums">{t.experienceYears} yr</span> },
    { header: "Sent", sort: "updatedAt", kind: "date", cell: (t) => <span className="whitespace-nowrap">{formatDate(t.updatedAt)}</span> },
    { header: "Actions", align: "right", cell: (t) => openButton(t._id, tutorName(t)) },
  ];
  const empty = <EmptyState icon={Presentation} title={table.isFiltered ? "No match" : "Nothing here"} desc={table.isFiltered ? "Try another search or filter." : undefined} />;

  return (
    <div>
      <PageHeader title="Tuitions" desc="Check a post before students see it. Call the number if something looks wrong." />
      <Panel flush>
        <StatusTabs
          label="Which list"
          value={tab}
          onChange={(status) =>
            table.set({ status, sort: status.startsWith("tutors") ? "updatedAt" : "createdAt", dir: status === "pending" || status === "tutors" ? "asc" : "desc", classLevel: "" })
          }
          tabs={TABS.map((t) => ({ ...t, count: t.value === "tutors-live" ? undefined : counts?.[t.value] }))}
        />
        <TableFilters
          state={table}
          search={onTutors ? "Department, institution, area or phone" : "Area, note or phone"}
          filters={onTutors ? [] : [{ key: "classLevel", label: "Class", options: [{ value: "", label: "Any class" }, ...TUITION_CLASSES.map((c) => ({ value: c.value, label: c.en }))] }]}
        />
        {onTutors ? (
          <DataTable
            label="Tutors"
            state={table}
            rows={tutors.data?.data.data ?? []}
            total={tutors.data?.data.meta.total ?? 0}
            columns={tutorColumns}
            rowKey={(t) => t._id}
            loading={tutors.isLoading}
            updating={tutors.isFetching}
            error={tutors.isError}
            onRetry={tutors.refetch}
            empty={empty}
            card={(t) => (
              <div className="space-y-2">
                {tutorCell(t)}
                <p className="text-base text-stone-700">{t.department}, {t.level}, {t.institution}</p>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-stone-600">Sent {formatDate(t.updatedAt)}</span>
                  {openButton(t._id, tutorName(t))}
                </div>
              </div>
            )}
          />
        ) : (
          <DataTable
            label="Tuition posts"
            state={table}
            rows={posts.data?.data.data ?? []}
            total={posts.data?.data.meta.total ?? 0}
            columns={postColumns}
            rowKey={(p) => p._id}
            loading={posts.isLoading}
            updating={posts.isFetching}
            error={posts.isError}
            onRetry={posts.refetch}
            empty={empty}
            card={(p) => (
              <div className="space-y-2">
                {postCell(p)}
                <p className="text-base text-stone-700">{money(p.pay)} a month, {p.daysPerWeek} days a week</p>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex flex-wrap items-center gap-2 text-sm text-stone-600">Sent {formatDate(p.createdAt)} {reportBadge(p)}</span>
                  {openButton(p._id, postTitle(p))}
                </div>
              </div>
            )}
          />
        )}
      </Panel>

      <Modal
        open={!!openPost || !!openTutor}
        onClose={() => setOpenId(null)}
        title={openPost ? postTitle(openPost) : openTutor ? tutorName(openTutor) : ""}
        wide
        footer={openPost ? buttons("post", openPost._id, openPost.status, openPost.reports.length > 0) : openTutor ? buttons("tutor", openTutor._id, openTutor.status) : undefined}
      >
        {openPost && (
          <div className="space-y-4 text-base text-stone-700">
            <p>
              {money(openPost.pay)} a month. {openPost.daysPerWeek} days a week, {labelOf(TUITION_TIMES, openPost.time, "en").toLowerCase()}. {labelOf(TUITION_MODES, openPost.mode, "en")}
              {openPost.area && `, ${place(openPost.area)}`}. Tutor: {labelOf(TUTOR_PREFERENCES, openPost.tutorPreference, "en").toLowerCase()}. Sent {formatDate(openPost.createdAt)}
            </p>
            {openPost.note && <p className="whitespace-pre-line break-words rounded-xl bg-stone-50 p-4 text-stone-900">{openPost.note}</p>}
            {openPost.reports.map((r) => (
              <p key={r._id} className="break-words text-red-700">{labelOf(REPORT_REASONS, r.reason, "en")}{r.detail && `: ${r.detail}`}</p>
            ))}
            {openPost.rejectReason && <p>Reason given: {openPost.rejectReason}</p>}
            <Person person={openPost.poster} contactNo={openPost.contactNo} />
          </div>
        )}
        {openTutor && (
          <div className="space-y-4 text-base text-stone-700">
            <p>{openTutor.department}, {openTutor.level}, {openTutor.institution}. Experience: {openTutor.experienceYears} yr. {openTutor.gender === "unsaid" ? "Gender not given" : labelOf(TUTOR_PREFERENCES, openTutor.gender, "en")}. {place(openTutor.area)}</p>
            <p>{labelsOf(TUITION_SUBJECTS, openTutor.subjects, "en")} ({labelsOf(TUITION_CLASSES, openTutor.classes, "en")})</p>
            {openTutor.about && <p className="whitespace-pre-line break-words rounded-xl bg-stone-50 p-4 text-stone-900">{openTutor.about}</p>}
            {openTutor.rejectReason && <p>Reason given: {openTutor.rejectReason}</p>}
            <Person person={openTutor.user} contactNo={openTutor.contactNo} />
          </div>
        )}
      </Modal>

      <Modal
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title="Why not?"
        footer={
          <>
            <button type="button" onClick={() => setRejecting(null)} className={btn.secondary}>Cancel</button>
            <button type="button" disabled={saving || !reason.trim()} onClick={() => rejecting && review(rejecting.kind, rejecting.id, "rejected", reason.trim())} className={btn.danger}>Reject</button>
          </>
        }
      >
        <Field label="Reason" hint="The person will read this, so write it in Bangla.">
          <textarea rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="যেমন: বেতনটা আবার লিখে জমা দাও" className={inputClass} />
        </Field>
      </Modal>
    </div>
  );
};

export default TuitionAdmin;
