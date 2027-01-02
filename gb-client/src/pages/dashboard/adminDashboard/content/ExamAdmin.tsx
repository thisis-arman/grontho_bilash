import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronLeft, FileQuestion, Flag, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { btn, EmptyState, errorMessage, Field, formatDate, inputClass, Modal, PageHeader, Panel } from "../../../../components/dashboard/ui";
import { DataTable, Stacked, StatusTabs, TableColumn, TableFilters } from "../../../../components/dashboard/table";
import { pageQuery, useSortedPage, useTableState } from "../../../../components/dashboard/useTableState";
import {
  AdminPaper,
  AdminQuestion,
  EXAM_SUBJECTS,
  EXAMS,
  ExamStatus,
  useAddQuestionsMutation,
  useGetAdminPapersQuery,
  useGetAdminQuestionsQuery,
  useRemoveQuestionMutation,
  useSavePaperMutation,
  useUpdateQuestionMutation,
} from "../../../../redux/features/exam/examApi";
import { LETTERS, parseQuestions } from "../../../exams/exam";

const examName = (value: string) => EXAMS.find((e) => e.value === value)?.en ?? value;
const subjectName = (value: string) => EXAM_SUBJECTS.find((s) => s.value === value)?.en ?? value;
const numberInput = { type: "number", className: inputClass } as const;

// Papers first; ?paper=<id> opens one paper's questions.
const ExamAdmin = () => {
  const [params, setParams] = useSearchParams();
  const { data, isLoading, isFetching, isError, refetch } = useGetAdminPapersQuery();
  const papers = data?.data ?? [];
  const open = papers.find((p) => p._id === params.get("paper"));
  const show = (id?: string) => setParams(id ? { paper: id } : {});
  return open ? (
    <Questions key={open._id} paper={open} onBack={() => show()} />
  ) : (
    <Papers papers={papers} loading={isLoading} updating={isFetching} error={isError} onRetry={refetch} onOpen={show} />
  );
};

type PaperForm = { exam: string; title: string; date: string; minutes: string; total: string; negative: string; status: ExamStatus };
const NEW_PAPER: PaperForm = { exam: "bcs", title: "", date: "", minutes: "120", total: "200", negative: "0.5", status: "draft" };
const PAPER_VALUES = { title: (p: AdminPaper) => p.title, date: (p: AdminPaper) => p.date, ready: (p: AdminPaper) => p.ready, reported: (p: AdminPaper) => p.reported };

const Papers = ({ papers, loading, updating, error, onRetry, onOpen }: { papers: AdminPaper[]; loading: boolean; updating: boolean; error: boolean; onRetry: () => void; onOpen: (id: string) => void }) => {
  const table = useTableState({ sort: "date", filters: { exam: "" } });
  const [editing, setEditing] = useState<{ id?: string; form: PaperForm } | null>(null);
  const [save, { isLoading: saving }] = useSavePaperMutation();
  const found = papers.filter((p) => (!table.filters.exam || p.exam === table.filters.exam) && p.title.toLowerCase().includes(table.q.trim().toLowerCase()));
  const { pageRows } = useSortedPage(found, table, PAPER_VALUES);

  const edit = (p: AdminPaper) =>
    setEditing({ id: p._id, form: { exam: p.exam, title: p.title, date: p.date.slice(0, 10), minutes: String(p.minutes), total: String(p.total), negative: String(p.negative), status: p.status } });
  const set = (patch: Partial<PaperForm>) => setEditing((e) => e && { ...e, form: { ...e.form, ...patch } });
  const submit = async () => {
    if (!editing) return;
    const { form, id } = editing;
    try {
      await save({ id, data: { ...form, title: form.title.trim(), minutes: Number(form.minutes), total: Number(form.total), negative: Number(form.negative) } }).unwrap();
      toast.success("Saved");
      setEditing(null);
    } catch (e) {
      toast.error(errorMessage(e, "Could not save"));
    }
  };
  const state = (p: AdminPaper) => (p.status === "draft" ? "Hidden" : p.ready ? "On the site" : "Shown as coming soon");
  const actions = (p: AdminPaper) => (
    <div className="flex justify-end gap-2">
      <button type="button" onClick={() => onOpen(p._id)} aria-label={`Questions of ${p.title}`} className={btn.primary}>Questions</button>
      <button type="button" onClick={() => edit(p)} aria-label={`Edit ${p.title}`} className={btn.icon}><Pencil size={18} aria-hidden="true" /></button>
    </div>
  );
  const columns: TableColumn<AdminPaper>[] = [
    { header: "Paper", sort: "title", cell: (p) => <Stacked title={p.title} sub={examName(p.exam)} /> },
    { header: "Exam date", sort: "date", kind: "date", from: "xl", cell: (p) => <span className="whitespace-nowrap">{formatDate(p.date)}</span> },
    { header: "Published", sort: "ready", kind: "number", align: "right", cell: (p) => <span className="whitespace-nowrap tabular-nums">{p.ready} of {p.total}</span> },
    { header: "Reported", sort: "reported", kind: "number", align: "right", cell: (p) => <span className={`tabular-nums ${p.reported ? "font-semibold text-red-700" : ""}`}>{p.reported}</span> },
    { header: "Students see", from: "xl", cell: state },
    { header: "Actions", align: "right", cell: actions },
  ];
  const f = editing?.form;
  return (
    <div>
      <PageHeader
        title="Job exams"
        desc="Previous papers students practise. A question shows only after you check its answer and publish it."
        action={<button type="button" onClick={() => setEditing({ form: NEW_PAPER })} className={btn.primary}><Plus size={18} aria-hidden="true" /> Add paper</button>}
      />
      <Panel flush>
        <TableFilters state={table} search="Paper name" filters={[{ key: "exam", label: "Exam", options: [{ value: "", label: "Any exam" }, ...EXAMS.map((e) => ({ value: e.value, label: e.en }))] }]} />
        <DataTable
          label="Papers"
          state={table}
          rows={pageRows}
          total={found.length}
          columns={columns}
          rowKey={(p) => p._id}
          loading={loading}
          updating={updating}
          error={error}
          onRetry={onRetry}
          empty={<EmptyState icon={FileQuestion} title={table.isFiltered ? "No match" : "No papers yet"} desc={table.isFiltered ? "Try another search or filter." : "Add a paper, then paste its questions."} />}
          card={(p) => (
            <div className="space-y-2">
              <Stacked title={p.title} sub={`${examName(p.exam)}, ${formatDate(p.date)}`} />
              <p className="text-base text-stone-700">{p.ready} of {p.total} published, {p.reported} reported. {state(p)}.</p>
              {actions(p)}
            </div>
          )}
        />
      </Panel>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Edit paper" : "Add paper"}
        footer={
          <>
            <button type="button" onClick={() => setEditing(null)} className={btn.secondary}>Cancel</button>
            <button type="button" disabled={saving || !f || f.title.trim().length < 3 || !f.date || !Number(f.minutes) || !Number(f.total)} onClick={submit} className={btn.primary}>Save</button>
          </>
        }
      >
        {f && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Name" hint="Students see this, so write it in Bangla."><input value={f.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} placeholder="যেমন: ৪০তম বিসিএস প্রিলিমিনারি" className={inputClass} /></Field>
            </div>
            <Field label="Exam"><select value={f.exam} onChange={(e) => set({ exam: e.target.value })} className={inputClass}>{EXAMS.map((e) => <option key={e.value} value={e.value}>{e.en}</option>)}</select></Field>
            <Field label="Exam date"><input type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} className={inputClass} /></Field>
            <Field label="Questions in the real paper"><input {...numberInput} min={1} max={500} value={f.total} onChange={(e) => set({ total: e.target.value })} /></Field>
            <Field label="Time, in minutes"><input {...numberInput} min={1} max={600} value={f.minutes} onChange={(e) => set({ minutes: e.target.value })} /></Field>
            <Field label="Marks lost for a wrong answer"><input {...numberInput} min={0} max={1} step={0.25} value={f.negative} onChange={(e) => set({ negative: e.target.value })} /></Field>
            <Field label="Students see it" hint="With no published question it is listed as coming soon."><select value={f.status} onChange={(e) => set({ status: e.target.value as ExamStatus })} className={inputClass}><option value="draft">No, hide it</option><option value="published">Yes</option></select></Field>
          </div>
        )}
      </Modal>
    </div>
  );
};

type QuestionForm = { no: string; subject: string; text: string; options: string; answer: string; why: string; figure: string };
const SAMPLE = "১. প্রথম প্রশ্ন\nক) …\nখ) …\nগ) …\nঘ) …\nউত্তর: খ\nব্যাখ্যা: …\n\n২. পরের প্রশ্ন";

const Questions = ({ paper, onBack }: { paper: AdminPaper; onBack: () => void }) => {
  const table = useTableState({ sort: "no", dir: "asc", size: 25, filters: { status: "draft", subject: "", reported: "" } });
  const { q, filters } = table;
  const status: ExamStatus = filters.status === "published" ? "published" : "draft";
  const { data, isLoading, isFetching, isError, refetch } = useGetAdminQuestionsQuery(
    { paper: paper._id, params: { ...pageQuery(table), q, status, subject: filters.subject, reported: filters.reported } },
    { refetchOnMountOrArgChange: true }
  );
  const [update, { isLoading: saving }] = useUpdateQuestionMutation();
  const [remove, { isLoading: removing }] = useRemoveQuestionMutation();
  const [add, { isLoading: adding }] = useAddQuestionsMutation();
  const [editing, setEditing] = useState<{ q: AdminQuestion; form: QuestionForm } | null>(null);
  const [deleting, setDeleting] = useState<AdminQuestion | null>(null);
  const [pasting, setPasting] = useState(false);
  const [paste, setPaste] = useState("");
  const [subject, setSubject] = useState("bangla");
  const parsed = paste.trim() ? parseQuestions(paste, subject) : null;

  const edit = (item: AdminQuestion) =>
    setEditing({ q: item, form: { no: String(item.no), subject: item.subject, text: item.text, options: item.options.join("\n"), answer: item.answer === null ? "" : String(item.answer), why: item.why, figure: item.figure ?? "" } });
  const set = (patch: Partial<QuestionForm>) => setEditing((e) => e && { ...e, form: { ...e.form, ...patch } });
  const attempt = async (work: () => Promise<unknown>, done: string, after?: () => void) => {
    try {
      await work();
      toast.success(done);
      after?.();
    } catch (e) {
      toast.error(errorMessage(e, "Could not save"));
    }
  };
  const save = (publish: boolean) => {
    if (!editing) return;
    const { form } = editing;
    return attempt(
      () =>
        update({
          id: editing.q._id,
          data: {
            no: Number(form.no),
            subject: form.subject,
            text: form.text.trim(),
            options: form.options.split("\n").map((o) => o.trim()).filter(Boolean),
            answer: form.answer === "" ? null : Number(form.answer),
            why: form.why.trim(),
            figure: form.figure.trim(),
            ...(publish && { status: "published" as const }),
          },
        }).unwrap(),
      publish ? "Published" : "Saved",
      () => setEditing(null)
    );
  };

  const answerText = (item: AdminQuestion) => (item.answer === null ? "No right answer" : `${LETTERS[item.answer]}. ${item.options[item.answer]}`);
  const actions = (item: AdminQuestion) => (
    <div className="flex justify-end gap-2">
      <button type="button" onClick={() => edit(item)} aria-label={`Check question ${item.no}`} className={item.status === "draft" ? btn.primary : btn.secondary}>{item.status === "draft" ? "Check" : "Edit"}</button>
      {item.status === "published" ? (
        <button type="button" disabled={saving} onClick={() => attempt(() => update({ id: item._id, data: { status: "draft" } }).unwrap(), "Hidden from students")} aria-label={`Hide question ${item.no}`} className={btn.secondary}>Hide</button>
      ) : (
        <button type="button" onClick={() => setDeleting(item)} aria-label={`Delete question ${item.no}`} className={btn.icon}><Trash2 size={18} aria-hidden="true" /></button>
      )}
    </div>
  );
  const columns: TableColumn<AdminQuestion>[] = [
    { header: "No.", sort: "no", kind: "number", cell: (item) => <span className="tabular-nums">{item.no}</span> },
    { header: "Question", cell: (item) => <Stacked title={item.text} sub={`Answer: ${answerText(item)}`} /> },
    { header: "Subject", sort: "subject", from: "xl", cell: (item) => subjectName(item.subject) },
    { header: "Reports", kind: "number", align: "right", cell: (item) => (item.reports.length ? <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-red-700"><Flag size={16} aria-hidden="true" />{item.reports.length}</span> : <span className="tabular-nums">0</span>) },
    { header: "Actions", align: "right", cell: actions },
  ];
  const f = editing?.form;
  const optionList = f?.options.split("\n").map((o) => o.trim()).filter(Boolean) ?? [];

  return (
    <div>
      <button type="button" onClick={onBack} className={`${btn.secondary} mb-4`}><ChevronLeft size={18} aria-hidden="true" /> All papers</button>
      <PageHeader
        title={paper.title}
        desc={`${paper.ready} of ${paper.total} questions are on the site. ${paper.added} added so far.`}
        action={<button type="button" onClick={() => setPasting(true)} className={btn.primary}><Plus size={18} aria-hidden="true" /> Add questions</button>}
      />
      <Panel flush>
        <StatusTabs label="Which questions" value={status} onChange={(next) => table.set({ status: next })} tabs={[{ value: "draft", label: "To check", count: data?.data.counts.draft }, { value: "published", label: "Published", count: data?.data.counts.published }]} />
        <TableFilters
          state={table}
          search="Question, option or explanation"
          filters={[
            { key: "subject", label: "Subject", options: [{ value: "", label: "Any subject" }, ...EXAM_SUBJECTS.map((s) => ({ value: s.value, label: s.en }))] },
            { key: "reported", label: "Reports", options: [{ value: "", label: "All" }, { value: "1", label: "Reported only" }] },
          ]}
        />
        <DataTable
          label="Questions"
          state={table}
          rows={data?.data.data ?? []}
          total={data?.data.meta.total ?? 0}
          columns={columns}
          rowKey={(item) => item._id}
          loading={isLoading}
          updating={isFetching}
          error={isError}
          onRetry={refetch}
          empty={<EmptyState icon={FileQuestion} title={table.isFiltered ? "No match" : "Nothing here"} desc={table.isFiltered ? "Try another search or filter." : status === "draft" ? "Questions you add wait here until you check them." : undefined} />}
          card={(item) => (
            <div className="space-y-2">
              <Stacked title={`${item.no}. ${item.text}`} sub={`Answer: ${answerText(item)}`} />
              <p className="text-base text-stone-700">{subjectName(item.subject)}{item.reports.length > 0 && `, ${item.reports.length} reported`}</p>
              {actions(item)}
            </div>
          )}
        />
      </Panel>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={`Question ${editing?.q.no ?? ""}`}
        wide
        footer={
          <>
            <button type="button" disabled={saving} onClick={() => save(false)} className={btn.secondary}>{editing?.q.status === "published" ? "Save" : "Save, keep hidden"}</button>
            {editing?.q.status === "draft" && <button type="button" disabled={saving || !f?.why.trim()} onClick={() => save(true)} className={btn.primary}>Answer is right, publish</button>}
          </>
        }
      >
        {editing && f && (
          <div className="space-y-4">
            {editing.q.reports.length > 0 && (
              <div className="rounded-xl bg-red-50 p-4">
                <p className="font-semibold text-stone-900">What students said</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-base text-stone-800">{editing.q.reports.map((r, i) => <li key={i} className="break-words">{r.text} <span className="text-stone-600">({formatDate(r.at)})</span></li>)}</ul>
                <button type="button" disabled={saving} onClick={() => attempt(() => update({ id: editing.q._id, data: { clearReports: true } }).unwrap(), "Reports cleared", () => setEditing(null))} className={`${btn.secondary} mt-3`}>Done with these, clear them</button>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Number in the paper"><input {...numberInput} min={1} max={paper.total} value={f.no} onChange={(e) => set({ no: e.target.value })} /></Field>
              <Field label="Subject"><select value={f.subject} onChange={(e) => set({ subject: e.target.value })} className={inputClass}>{EXAM_SUBJECTS.map((s) => <option key={s.value} value={s.value}>{s.en}</option>)}</select></Field>
            </div>
            <Field label="Question"><textarea rows={3} maxLength={1500} value={f.text} onChange={(e) => set({ text: e.target.value })} className={inputClass} /></Field>
            <Field label="Options" hint="One on each line, in the order of the paper."><textarea rows={4} value={f.options} onChange={(e) => set({ options: e.target.value })} className={inputClass} /></Field>
            <Field label="Right answer"><select value={f.answer} onChange={(e) => set({ answer: e.target.value })} className={inputClass}><option value="">No single right answer</option>{optionList.map((o, i) => <option key={i} value={i}>{LETTERS[i]}. {o}</option>)}</select></Field>
            <Field label="Explanation" hint="In your own words. Needed before publishing."><textarea rows={4} maxLength={2000} value={f.why} onChange={(e) => set({ why: e.target.value })} className={inputClass} /></Field>
            <Field label="Drawing (SVG code)" hint="Only for questions that come with a picture."><textarea rows={2} maxLength={12000} value={f.figure} onChange={(e) => set({ figure: e.target.value })} className={inputClass} /></Field>
            {editing.q.checkedAt && <p className="text-base text-stone-600">Last checked by {editing.q.checkedBy?.name ?? "a deleted account"}, {formatDate(editing.q.checkedAt)}</p>}
          </div>
        )}
      </Modal>

      <Modal
        open={pasting}
        onClose={() => setPasting(false)}
        title="Add questions"
        wide
        footer={
          <>
            <button type="button" onClick={() => setPasting(false)} className={btn.secondary}>Cancel</button>
            <button
              type="button"
              disabled={adding || !parsed?.questions.length || parsed.problems.length > 0}
              onClick={() => parsed && attempt(() => add({ paper: paper._id, questions: parsed.questions }).unwrap(), `${parsed.questions.length} added, now check them`, () => { setPaste(""); setPasting(false); table.set({ status: "draft" }); })}
              className={btn.primary}
            >
              Add {parsed && !parsed.problems.length ? parsed.questions.length : ""} questions
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Subject of these questions"><select value={subject} onChange={(e) => setSubject(e.target.value)} className={inputClass}>{EXAM_SUBJECTS.map((s) => <option key={s.value} value={s.value}>{s.en}</option>)}</select></Field>
          <Field label="Questions" hint="Write নেই as the answer when no option is right. They stay hidden until you check them."><textarea rows={12} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={SAMPLE} className={inputClass} /></Field>
          {parsed && (parsed.problems.length ? <ul role="alert" className="list-disc space-y-1 pl-5 text-base text-red-700">{parsed.problems.slice(0, 8).map((p, i) => <li key={i} className="break-words">{p}</li>)}</ul> : <p className="text-base text-stone-700">{parsed.questions.length} questions read, number {parsed.questions[0].no} to {parsed.questions[parsed.questions.length - 1].no}.</p>)}
        </div>
      </Modal>

      <Modal
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title={`Delete question ${deleting?.no ?? ""}?`}
        footer={
          <>
            <button type="button" onClick={() => setDeleting(null)} className={btn.secondary}>Cancel</button>
            <button type="button" disabled={removing} onClick={() => deleting && attempt(() => remove(deleting._id).unwrap(), "Deleted", () => setDeleting(null))} className={btn.danger}>Delete</button>
          </>
        }
      >
        <p className="break-words text-base text-stone-700">{deleting?.text}</p>
      </Modal>
    </div>
  );
};

export default ExamAdmin;
