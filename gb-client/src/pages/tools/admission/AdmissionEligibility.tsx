import { useMemo, useState } from "react";
import { Check, ChevronDown, CircleHelp, ExternalLink, School, Share2, X } from "lucide-react";
import { toast } from "sonner";
import ToolHeader from "../ToolHeader";
import { card, input, label, secondaryButton, segment, segmentGroup } from "../toolStyles";
import { AdmissionUnit, HscGroup, HscSubject, useGetAdmissionUnitsQuery } from "../../../redux/features/admission/admissionApi";
import { checkDepartment, checkUnit, GROUP_SUBJECTS, GROUPS, ruleFor, Student, SUBJECTS, Verdict } from "./eligibility";

const SSC_YEARS = [2024, 2023, 2022, 2021, 2020];
const HSC_YEARS = [2026, 2025, 2024, 2023];
const GRADES: [string, number][] = [["A+", 5], ["A", 4], ["A-", 3.5], ["B", 3], ["C", 2], ["D", 1]];

const STATUS: Record<Verdict["status"], { text: string; icon: typeof Check; className: string }> = {
  yes: { text: "আবেদনের যোগ্য", icon: Check, className: "text-emerald-700" },
  check: { text: "আরও তথ্য লাগবে", icon: CircleHelp, className: "text-amber-700" },
  no: { text: "যোগ্য নও", icon: X, className: "text-red-700" },
};
const ORDER: Verdict["status"][] = ["yes", "check", "no"];

const bnDate = (iso: string) => new Date(iso).toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" });
const validGpa = (text: string) => text.trim() !== "" && Number(text) >= 1 && Number(text) <= 5;

const StatusMark = ({ status, closed }: { status: Verdict["status"]; closed?: boolean }) => {
  const { text, icon: Icon, className } = STATUS[status];
  return (
    <span className={`inline-flex flex-shrink-0 items-center gap-1.5 text-sm font-bold ${className}`}>
      <Icon size={16} aria-hidden="true" /> {closed && status === "yes" ? "শর্ত মিলেছে, সময় শেষ" : text}
    </span>
  );
};

const UnitRow = ({ unit, student, verdict, open }: { unit: AdmissionUnit; student: Student; verdict: Verdict; open: boolean }) => {
  const rule = ruleFor(unit, student.group);
  return (
    <li className="py-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <h4 className="font-display text-lg font-bold text-stone-900">{unit.unit}</h4>
        <StatusMark status={verdict.status} closed={!open} />
      </div>
      <p className="text-sm text-stone-600">{unit.covers}</p>

      {verdict.reasons.length > 0 && (
        <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm font-semibold text-stone-800">
          {verdict.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}

      <details className="group mt-2">
        <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-1 rounded text-sm font-semibold text-stone-700 hover:text-stone-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 [&::-webkit-details-marker]:hidden">
          শর্ত, ফি ও তারিখ
          <ChevronDown size={16} aria-hidden="true" className="transition-transform group-open:rotate-180 motion-reduce:transition-none" />
        </summary>
        <dl className="mt-1 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {rule && (
            <div>
              <dt className="text-stone-500">ন্যূনতম GPA (৪র্থ বিষয়সহ)</dt>
              <dd className="text-stone-900">
                SSC {rule.minSsc.toFixed(2)}, HSC {rule.minHsc.toFixed(2)}, মোট {rule.minTotal.toFixed(2)}
              </dd>
            </div>
          )}
          <div>
            <dt className="text-stone-500">ভর্তি পরীক্ষা</dt>
            <dd className="text-stone-900">{unit.exam}</dd>
          </div>
          <div>
            <dt className="text-stone-500">আবেদন ফি</dt>
            <dd className="text-stone-900">{unit.fee ? `${unit.fee.toLocaleString("bn-BD")} টাকা` : "সার্কুলারে দেখে নাও"}</dd>
          </div>
          <div>
            <dt className="text-stone-500">সেকেন্ড টাইম</dt>
            <dd className="text-stone-900">{unit.hscYears.length > 1 ? "আবেদন করা যায়" : "আবেদন করা যায় না"}</dd>
          </div>
        </dl>
        {unit.notes.length > 0 && (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-stone-600">
            {unit.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
      </details>

      {open && unit.departments.length > 0 && verdict.status !== "no" && (
        <details className="group">
          <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-1 rounded text-sm font-semibold text-stone-700 hover:text-stone-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 [&::-webkit-details-marker]:hidden">
            কোন বিভাগে কী লাগে
            <ChevronDown size={16} aria-hidden="true" className="transition-transform group-open:rotate-180 motion-reduce:transition-none" />
          </summary>
          <ul className="divide-y divide-stone-100">
            {unit.departments.map((d) => {
              const v = checkDepartment(d, student);
              return (
                <li key={d.name} className="py-3">
                  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                    <span className="min-w-0 text-sm font-semibold text-stone-900">{d.name}</span>
                    <StatusMark status={v.status} />
                  </div>
                  {[...v.reasons, ...(d.note ? [d.note] : [])].map((r) => (
                    <p key={r} className="mt-0.5 text-sm text-stone-600">{r}</p>
                  ))}
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </li>
  );
};

type Checked = { unit: AdmissionUnit; verdict: Verdict };

const University = ({ name, rows, student, open }: { name: string; rows: Checked[]; student: Student; open: boolean }) => {
  const { applyEnd, applyUrl, circularUrl, session, checkedAt } = rows[0].unit;
  const sorted = [...rows].sort((a, b) => ORDER.indexOf(a.verdict.status) - ORDER.indexOf(b.verdict.status));
  return (
    <section className={card}>
      <h3 className="font-display text-xl font-bold text-stone-900">{name}</h3>
      <p className="mt-1 text-sm text-stone-600">
        {open ? "আবেদনের শেষ দিন" : "আবেদন শেষ হয়েছে"} <strong className="text-stone-900">{bnDate(applyEnd)}</strong>
      </p>
      <ul className="mt-2 divide-y divide-stone-200">
        {sorted.map(({ unit, verdict }) => (
          <UnitRow key={unit._id} unit={unit} student={student} verdict={verdict} open={open} />
        ))}
      </ul>
      <div className="flex flex-wrap gap-3 border-t border-stone-200 pt-4">
        <a href={circularUrl} target="_blank" rel="noopener noreferrer" className={secondaryButton}>
          অফিসিয়াল সার্কুলার <ExternalLink size={15} aria-hidden="true" />
        </a>
        {open && applyUrl !== circularUrl && (
          <a href={applyUrl} target="_blank" rel="noopener noreferrer" className={secondaryButton}>
            আবেদনের সাইট <ExternalLink size={15} aria-hidden="true" />
          </a>
        )}
      </div>
      <p className="mt-3 text-xs text-stone-500">
        শিক্ষাবর্ষ {session}। সার্কুলারের সঙ্গে মিলিয়ে দেখা হয়েছে {bnDate(checkedAt)}।
      </p>
    </section>
  );
};

const byUniversity = (rows: Checked[]) => {
  const groups = new Map<string, Checked[]>();
  for (const row of rows) groups.set(row.unit.university, [...(groups.get(row.unit.university) ?? []), row]);
  return [...groups];
};

const AdmissionEligibility = () => {
  const [group, setGroup] = useState<HscGroup>("science");
  const [ssc, setSsc] = useState("");
  const [hsc, setHsc] = useState("");
  const [sscYear, setSscYear] = useState(2024);
  const [hscYear, setHscYear] = useState(2026);
  const [grades, setGrades] = useState<Student["grades"]>({});
  const { data, isLoading, isError, refetch } = useGetAdmissionUnitsQuery();

  const ready = validGpa(ssc) && validGpa(hsc);
  const wrong = [ssc, hsc].some((v) => v.trim() !== "" && !validGpa(v));

  const result = useMemo(() => {
    if (!ready || !data) return null;
    // Only this group's subjects count: grades typed before switching group must not leak in.
    const own = Object.fromEntries(GROUP_SUBJECTS[group].filter((s) => grades[s] !== undefined).map((s) => [s, grades[s]]));
    const student: Student = { group, ssc: Number(ssc), hsc: Number(hsc), sscYear, hscYear, grades: own };
    const rows = data.data.map((unit) => ({ unit, verdict: checkUnit(unit, student) }));
    const now = Date.now();
    const open = rows.filter((r) => new Date(r.unit.applyEnd).getTime() >= now);
    return { student, open, closed: rows.filter((r) => !open.includes(r)), count: open.filter((r) => r.verdict.status === "yes").length };
  }, [ready, data, group, ssc, hsc, sscYear, hscYear, grades]);

  const share = async () => {
    if (!result) return;
    const list = result.open.filter((r) => r.verdict.status === "yes").map((r) => `${r.unit.university}, ${r.unit.unit}`);
    // The address carries no GPA, so sharing it gives nothing away.
    const url = `${window.location.origin}/tools/admission-eligibility`;
    const text = `${list.length ? `আমি আবেদন করতে পারব:\n${list.join("\n")}\n\n` : ""}তুমি কোথায় পারবে দেখো: ${url}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        toast.success("কপি হয়েছে, এখন যেখানে খুশি পেস্ট করো");
      }
    } catch (error) {
      if ((error as Error).name !== "AbortError") toast.error("শেয়ার করা গেল না");
    }
  };

  const yearSelect = (text: string, value: number, years: number[], onChange: (y: number) => void) => (
    <label className="block">
      <span className={label}>{text}</span>
      <select value={value} onChange={(e) => onChange(Number(e.target.value))} className={input}>
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
        <option value={0}>অন্য সাল</option>
      </select>
    </label>
  );
  const gpaInput = (text: string, value: string, onChange: (v: string) => void) => (
    <label className="block">
      <span className={label}>{text}</span>
      <input type="number" inputMode="decimal" min={1} max={5} step="0.01" value={value} onChange={(e) => onChange(e.target.value)} placeholder="যেমন 4.50" className={input} />
    </label>
  );

  return (
    <>
      <ToolHeader
        icon={School}
        title="কোন বিশ্ববিদ্যালয়ে আবেদন করতে পারবে"
        desc="SSC ও HSC-র GPA বসাও। অফিসিয়াল সার্কুলারের শর্ত মিলিয়ে দেখাব কোন ইউনিটে আবেদন করতে পারবে, আর না পারলে কেন।"
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:items-start">
        <div className={`${card} lg:sticky lg:top-24`}>
          <p className={label}>HSC-তে কোন শাখা</p>
          <div className={`${segmentGroup} mb-5`} role="group" aria-label="HSC-তে কোন শাখা">
            {GROUPS.map((g) => (
              <button key={g.value} type="button" aria-pressed={group === g.value} onClick={() => setGroup(g.value)} className={`${segment(group === g.value)} !px-1.5`}>
                {g.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-4">
            {gpaInput("SSC GPA", ssc, setSsc)}
            {yearSelect("SSC পাসের সাল", sscYear, SSC_YEARS, setSscYear)}
            {gpaInput("HSC GPA", hsc, setHsc)}
            {yearSelect("HSC পাসের সাল", hscYear, HSC_YEARS, setHscYear)}
          </div>
          <p className={`mt-2 text-xs ${wrong ? "font-semibold text-red-700" : "text-stone-500"}`} role={wrong ? "alert" : undefined}>
            {wrong ? "GPA 1.00 থেকে 5.00 এর মধ্যে হতে হবে।" : "৪র্থ বিষয়সহ GPA দাও। দাখিল, আলিম ও সমমান হলেও চলবে।"}
          </p>

          <details className="group mt-4 border-t border-stone-200 pt-3">
            <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between rounded text-sm font-semibold text-stone-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 [&::-webkit-details-marker]:hidden">
              HSC-র বিষয়ভিত্তিক গ্রেড (ঐচ্ছিক)
              <ChevronDown size={16} aria-hidden="true" className="transition-transform group-open:rotate-180 motion-reduce:transition-none" />
            </summary>
            <p className="mb-3 text-xs text-stone-500">কিছু ইউনিট ও বিভাগে নির্দিষ্ট বিষয়ে আলাদা গ্রেড লাগে।</p>
            <div className="grid grid-cols-2 gap-3">
              {GROUP_SUBJECTS[group].map((s: HscSubject) => (
                <label key={s} className="block">
                  <span className={label}>{SUBJECTS[s]}</span>
                  <select
                    value={grades[s] ?? ""}
                    onChange={(e) => setGrades((g) => ({ ...g, [s]: e.target.value === "" ? undefined : Number(e.target.value) }))}
                    className={input}
                  >
                    <option value="">দিইনি</option>
                    {GRADES.map(([g, p]) => (
                      <option key={g} value={p}>
                        {g}
                      </option>
                    ))}
                    <option value={0}>বিষয়টা ছিল না</option>
                  </select>
                </label>
              ))}
            </div>
          </details>
        </div>

        <div className="min-w-0 space-y-6">
          {isLoading ? (
            <p className={`${card} py-10 text-center text-stone-500`}>সার্কুলারের তথ্য আনা হচ্ছে…</p>
          ) : isError ? (
            <div className={`${card} py-10 text-center`}>
              <p className="mb-4 text-stone-700">তথ্য আনা গেল না। ইন্টারনেট দেখে আবার চেষ্টা করো।</p>
              <button type="button" onClick={() => refetch()} className={secondaryButton}>
                আবার চেষ্টা করো
              </button>
            </div>
          ) : !data?.data.length ? (
            <p className={`${card} py-10 text-center text-stone-600`}>এ বছরের সার্কুলার এখনো যোগ করা হয়নি। কয়েক দিন পর আবার দেখো।</p>
          ) : !result ? (
            <p className={`${card} py-10 text-center text-stone-600`}>
              SSC ও HSC-র GPA বসালেই এখানে ফল দেখাবে। এখন {[...new Set(data.data.map((u) => u.university))].join(", ")} আছে।
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3" aria-live="polite">
                <h2 className="font-display text-2xl font-bold text-stone-900">
                  {!result.open.length
                    ? "এখন কোথাও আবেদন চলছে না"
                    : result.count
                      ? `এখন ${result.count.toLocaleString("bn-BD")}টা ইউনিটে আবেদন করতে পারবে`
                      : "এখন খোলা কোনো ইউনিটে শর্ত মিলছে না"}
                </h2>
                <button type="button" onClick={share} className={secondaryButton}>
                  <Share2 size={16} aria-hidden="true" /> শেয়ার করো
                </button>
              </div>
              <p className="!mt-2 text-sm text-stone-600">
                এটা শুধু আবেদনের যোগ্যতা। ভর্তি হবে কিনা, তা ঠিক হবে ভর্তি পরীক্ষা, মেধাক্রম আর আসনে। কোটা, GCE ও ডিপ্লোমার শর্ত আলাদা।
              </p>
              {byUniversity(result.open).map(([name, rows]) => (
                <University key={name} name={name} rows={rows} student={result.student} open />
              ))}
              {result.closed.length > 0 && (
                <details className="group">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-5 py-3 font-semibold text-stone-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 [&::-webkit-details-marker]:hidden">
                    <span>আবেদন শেষ হয়ে গেছে: {byUniversity(result.closed).map(([name]) => name).join(", ")}</span>
                    <ChevronDown size={18} aria-hidden="true" className="flex-shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                  </summary>
                  <div className="mt-4 space-y-6">
                    {byUniversity(result.closed).map(([name, rows]) => (
                      <University key={name} name={name} rows={rows} student={result.student} open={false} />
                    ))}
                  </div>
                </details>
              )}
            </>
          )}
          {!isLoading && !isError && (
            <p className="text-sm text-stone-600">
              GST গুচ্ছের শর্ত আমরা এখনো অফিসিয়াল সার্কুলার থেকে মিলিয়ে দেখতে পারিনি, তাই এখানে নেই। দেখো{" "}
              <a href="https://gstadmission.ac.bd/" target="_blank" rel="noopener noreferrer" className="font-semibold text-stone-900 underline">
                gstadmission.ac.bd
              </a>
            </p>
          )}
        </div>
      </div>
    </>
  );
};

export default AdmissionEligibility;
