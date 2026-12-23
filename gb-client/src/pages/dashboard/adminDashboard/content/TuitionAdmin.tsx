import { useState } from "react";
import { Check, Presentation, X } from "lucide-react";
import { toast } from "sonner";
import { Badge, btn, EmptyState, errorMessage, ErrorState, Field, formatDate, inputClass, LoadingRows, Modal, money, PageHeader, Pagination, Panel } from "../../../../components/dashboard/ui";
import {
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
type Tab = (typeof TABS)[number]["value"];
type Rejecting = { kind: "post" | "tutor"; id: string };

const place = (area?: { district: string; upazila?: string } | null) => (area ? [area.upazila, area.district].filter(Boolean).join(", ") : "No area");

const Person = ({ person, contactNo }: { person: { name: string; email: string; contactNo: string; status: string } | null; contactNo: string }) => (
  <p className="mt-2 break-words text-sm text-stone-600">
    {person ? `${person.name}, ${person.email}` : "Deleted account"}. Phone given: {contactNo}
    {person && person.contactNo && !person.contactNo.endsWith(contactNo.slice(-10)) && ` (account phone: ${person.contactNo})`}
    {person?.status === "blocked" && <strong className="text-red-700"> Account blocked</strong>}
  </p>
);

const TuitionAdmin = () => {
  const [tab, setTab] = useState<Tab>("pending");
  const [page, setPage] = useState(1);
  const [rejecting, setRejecting] = useState<Rejecting | null>(null);
  const [reason, setReason] = useState("");
  const onTutors = tab === "tutors" || tab === "tutors-live";
  const posts = useGetAdminTuitionsQuery({ status: onTutors ? "pending" : tab, page: onTutors ? 1 : page }, { refetchOnMountOrArgChange: true });
  const tutors = useGetAdminTutorsQuery({ status: tab === "tutors" ? "pending" : "published", page }, { skip: !onTutors, refetchOnMountOrArgChange: true });
  const [reviewPost, { isLoading: savingPost }] = useReviewTuitionMutation();
  const [reviewTutor, { isLoading: savingTutor }] = useReviewTutorMutation();
  const saving = savingPost || savingTutor;
  const counts = posts.data?.data.counts;
  const list = onTutors ? tutors : posts;
  const meta = list.data?.data.meta;

  const review = async (kind: "post" | "tutor", id: string, status: "published" | "rejected", rejectReason?: string) => {
    try {
      await (kind === "post" ? reviewPost : reviewTutor)({ id, status, ...(rejectReason && { rejectReason }) }).unwrap();
      toast.success(status === "published" ? "Published" : "Rejected");
      setRejecting(null);
      setReason("");
    } catch (error) {
      toast.error(errorMessage(error, "Could not save"));
    }
  };

  const buttons = (kind: "post" | "tutor", id: string, status: string, reported = false) => (
    <div className="mt-3 flex flex-wrap gap-2">
      {status !== "closed" && (status !== "published" || reported) && (
        <button type="button" disabled={saving} onClick={() => review(kind, id, "published")} className={btn.primary}>
          <Check size={16} aria-hidden="true" /> {reported && status === "published" ? "Keep, clear reports" : "Publish"}
        </button>
      )}
      {status !== "rejected" && (
        <button type="button" disabled={saving} onClick={() => setRejecting({ kind, id })} className={btn.secondary}>
          <X size={16} aria-hidden="true" /> {status === "pending" ? "Reject" : "Take down"}
        </button>
      )}
    </div>
  );

  const empty = onTutors ? !tutors.data?.data.data.length : !posts.data?.data.data.length;

  return (
    <div>
      <PageHeader title="Tuitions" desc="Check a post before students see it. Call the number if something looks wrong." />
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Which list">
        {TABS.map((t) => {
          const n = t.value === "tutors-live" ? undefined : counts?.[t.value];
          return (
            <button key={t.value} type="button" aria-pressed={tab === t.value} onClick={() => { setTab(t.value); setPage(1); }} className={tab === t.value ? btn.primary : btn.secondary}>
              {t.label}{n ? ` (${n})` : ""}
            </button>
          );
        })}
      </div>
      <Panel flush>
        {list.isLoading ? (
          <LoadingRows />
        ) : list.isError ? (
          <ErrorState onRetry={list.refetch} />
        ) : empty ? (
          <EmptyState icon={Presentation} title="Nothing here" />
        ) : onTutors ? (
          <ul className="divide-y divide-stone-100">
            {tutors.data?.data.data.map((t) => (
              <li key={t._id} className="px-4 py-4 sm:px-5">
                <p className="font-semibold text-stone-900">{t.user?.name ?? "Deleted account"}</p>
                <p className="text-sm text-stone-700">{t.department}, {t.level}, {t.institution}. Experience: {t.experienceYears} yr. {t.gender === "unsaid" ? "Gender not given" : labelOf(TUTOR_PREFERENCES, t.gender, "en")}. {place(t.area)}</p>
                <p className="text-sm text-stone-600">{labelsOf(TUITION_SUBJECTS, t.subjects, "en")} ({labelsOf(TUITION_CLASSES, t.classes, "en")})</p>
                {t.about && <p className="mt-2 whitespace-pre-line break-words text-sm text-stone-800">{t.about}</p>}
                <Person person={t.user} contactNo={t.contactNo} />
                {buttons("tutor", t._id, t.status)}
              </li>
            ))}
          </ul>
        ) : (
          <ul className="divide-y divide-stone-100">
            {posts.data?.data.data.map((p) => (
              <li key={p._id} className="px-4 py-4 sm:px-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="font-semibold text-stone-900">{labelOf(TUITION_CLASSES, p.classLevel, "en")}: {labelsOf(TUITION_SUBJECTS, p.subjects, "en")}</p>
                  {p.reports.length > 0 && <Badge tone="red">{`${p.reports.length} report${p.reports.length > 1 ? "s" : ""}`}</Badge>}
                </div>
                <p className="text-sm text-stone-700">
                  {money(p.pay)} a month. {p.daysPerWeek} days a week, {labelOf(TUITION_TIMES, p.time, "en").toLowerCase()}. {labelOf(TUITION_MODES, p.mode, "en")}{p.area && `, ${place(p.area)}`}. Tutor: {labelOf(TUTOR_PREFERENCES, p.tutorPreference, "en").toLowerCase()}. Sent {formatDate(p.createdAt)}
                </p>
                {p.note && <p className="mt-2 whitespace-pre-line break-words text-sm text-stone-800">{p.note}</p>}
                {p.reports.map((r) => (
                  <p key={r._id} className="mt-2 break-words text-sm text-red-700">{labelOf(REPORT_REASONS, r.reason, "en")}{r.detail && `: ${r.detail}`}</p>
                ))}
                {p.rejectReason && <p className="mt-2 text-sm text-stone-600">Reason given: {p.rejectReason}</p>}
                <Person person={p.poster} contactNo={p.contactNo} />
                {buttons("post", p._id, p.status, p.reports.length > 0)}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {meta && <Pagination page={page} pageCount={meta.totalPages} onChange={setPage} />}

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
