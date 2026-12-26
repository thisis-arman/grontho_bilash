import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import AreaSelects from "../../components/AreaSelects";
import { errorMessage } from "../../components/dashboard/ui";
import { bnNumber } from "../../i18n/labels";
import {
  PostInput,
  TuitionPost,
  TUITION_CLASSES,
  TUITION_MODES,
  TUITION_SUBJECTS,
  TUITION_TIMES,
  TUTOR_PREFERENCES,
  TutorPreference,
  useGetOwnTuitionQuery,
  useSaveTuitionMutation,
} from "../../redux/features/tuition/tuitionApi";
import { container, pageTitle, sectionTitle } from "../../components/ui/page";
import { getMyArea } from "../../utils/area";
import { usePageMeta } from "../../utils/usePageMeta";
import { Agree, control, Group, ManyChoices, OneChoice, phoneProblem, primary, Problem, secondary, showFirstProblem, toNumber } from "./parts";

const Form = ({ id, start }: { id?: string; start?: TuitionPost & { contactNo: string } }) => {
  const navigate = useNavigate();
  const [save, { isLoading }] = useSaveTuitionMutation();
  const [form, setForm] = useState({
    classLevel: start?.classLevel ?? "",
    subjects: start?.subjects ?? [],
    mode: start?.mode ?? "student-home",
    area: start ? start.area : getMyArea(),
    daysPerWeek: start?.daysPerWeek ?? 3,
    time: start?.time ?? "flexible",
    pay: start ? String(start.pay) : "",
    tutorPreference: start?.tutorPreference ?? ("any" as TutorPreference),
    note: start?.note ?? "",
    contactNo: start?.contactNo ?? "",
    guardianOrAdult: false,
  });
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const pay = toNumber(form.pay);
  const problems = {
    classLevel: form.classLevel ? "" : "কোন ক্লাস, বলো।",
    subjects: form.subjects.length ? "" : "অন্তত একটা সাবজেক্ট লাগবে।",
    area: form.mode === "online" || form.area ? "" : "কোন জেলা, বলো।",
    pay: pay >= 300 ? "" : "মাসে কত দেবে, লেখো। কমপক্ষে ৩০০ টাকা।",
    contactNo: phoneProblem(form.contactNo),
    guardianOrAdult: form.guardianOrAdult ? "" : "এখানে টিক দাও।",
  };
  const error = (key: keyof typeof problems) => (tried ? problems[key] : "");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (Object.values(problems).some(Boolean)) {
      setTried(true);
      showFirstProblem();
      return;
    }
    const data: PostInput = { ...form, pay, note: form.note.trim(), area: form.mode === "online" ? null : form.area };
    try {
      await save({ id, data }).unwrap();
      toast.success("পোস্ট পেয়েছি। আমরা দেখে চালু করব।");
      navigate("/user/tuitions");
    } catch (error) {
      toast.error(errorMessage(error, "জমা দেওয়া গেল না"));
    }
  };

  return (
    <form onSubmit={submit} noValidate className="mt-8 space-y-7">
      <h2 className={sectionTitle}>কী পড়াতে হবে</h2>
      <Group label="কোন ক্লাস?" error={error("classLevel")}><OneChoice options={TUITION_CLASSES} value={form.classLevel} onChange={(classLevel) => set({ classLevel })} /></Group>
      <Group label="কোন কোন সাবজেক্ট?" error={error("subjects")}><ManyChoices options={TUITION_SUBJECTS} value={form.subjects} onChange={(subjects) => set({ subjects })} /></Group>
      <h2 className={`${sectionTitle} border-t border-stone-200 pt-8`}>কোথায় আর কখন</h2>
      <Group label="কোথায় পড়াবে?"><OneChoice options={TUITION_MODES} value={form.mode} onChange={(mode) => set({ mode })} /></Group>
      {form.mode !== "online" && (
        <div>
          <AreaSelects id="tuition-area" value={form.area} onChange={(area) => set({ area })} />
          <Problem text={error("area")} />
          <p className="mt-2 text-base leading-relaxed text-stone-600">বাসার ঠিকানা এখানে লিখো না। টিউটর ঠিক হলে ফোনে বলে দিও।</p>
        </div>
      )}
      <div className="grid gap-7 sm:grid-cols-2 sm:gap-4">
        <label className="block text-lg font-semibold text-stone-900">
          সপ্তাহে কত দিন?
          <select value={form.daysPerWeek} onChange={(e) => set({ daysPerWeek: Number(e.target.value) })} className={`${control} mt-2 font-normal`}>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{bnNumber(n)} দিন</option>)}
          </select>
        </label>
      </div>
      <Group label="কখন পড়াবে?"><OneChoice options={TUITION_TIMES} value={form.time} onChange={(time) => set({ time })} /></Group>

      <h2 className={`${sectionTitle} border-t border-stone-200 pt-8`}>টিউটর আর বেতন</h2>
      <div className="grid sm:grid-cols-2">
        <label className="block text-lg font-semibold text-stone-900">
          মাসে কত টাকা দেবে?
          <input inputMode="numeric" value={form.pay} onChange={(e) => set({ pay: e.target.value })} placeholder="যেমন: ৫০০০" aria-invalid={!!error("pay")} className={`${control} mt-2 font-normal`} />
          <Problem text={error("pay")} />
        </label>
      </div>
      <Group label="কেমন টিউটর লাগবে?"><OneChoice options={TUTOR_PREFERENCES} value={form.tutorPreference} onChange={(v) => set({ tutorPreference: v as TutorPreference })} /></Group>
      <label className="block text-lg font-semibold text-stone-900">
        আর কিছু বলবে? (না লিখলেও চলবে)
        <textarea rows={3} maxLength={300} value={form.note} onChange={(e) => set({ note: e.target.value })} className={`${control} mt-2 !h-auto py-2 font-normal`} />
        <span className="mt-2 block text-base font-normal text-stone-600">এটা সবাই দেখবে। এখানে নম্বর বা লিংক দিও না।</span>
      </label>
      <label className="block text-lg font-semibold text-stone-900">
        মোবাইল নম্বর
        <input type="tel" autoComplete="tel" value={form.contactNo} onChange={(e) => set({ contactNo: e.target.value })} placeholder="01XXXXXXXXX" aria-invalid={!!error("contactNo")} className={`${control} mt-2 font-normal`} />
        <Problem text={error("contactNo")} />
        <span className="mt-2 block text-base font-normal text-stone-600">সবাই দেখবে না। শুধু যে টিউটরকে বেছে নেবে সে দেখবে, আর পোস্ট দেখার সময় আমরা।</span>
      </label>
      <div>
        <Agree checked={form.guardianOrAdult} onChange={(guardianOrAdult) => set({ guardianOrAdult })}>
          আমি শিক্ষার্থীর অভিভাবক, অথবা আমার বয়স ১৮ বা তার বেশি।
        </Agree>
        <Problem text={error("guardianOrAdult")} />
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={isLoading} className={primary}>{isLoading ? "জমা হচ্ছে..." : "পোস্ট দাও"}</button>
        <button type="button" onClick={() => navigate(-1)} className={secondary}>থাক</button>
      </div>
    </form>
  );
};

const TuitionForm = () => {
  const { id } = useParams();
  const { data, isError, refetch } = useGetOwnTuitionQuery(id ?? "", { skip: !id, refetchOnMountOrArgChange: true });
  usePageMeta("টিউটর চেয়ে পোস্ট", undefined, undefined, { noindex: true });
  return (
    <div className="min-h-screen bg-stone-50">
      <div className={`${container} pb-20 pt-8 sm:pt-12`}>
        <div className="mx-auto max-w-2xl">
          <h1 className={pageTitle}>{id ? "পোস্ট বদলাও" : "টিউটর চেয়ে পোস্ট দাও"}</h1>
          <p className="mt-2 text-lg leading-relaxed text-stone-600">আমরা দেখে পোস্ট চালু করব। কোনো টাকা লাগে না।</p>
          {!id ? (
            <Form />
          ) : data ? (
            <Form key={id} id={id} start={data.data} />
          ) : isError ? (
            <button type="button" onClick={refetch} className={`${secondary} mt-6`}>লোড হয়নি, আবার চেষ্টা করো</button>
          ) : (
            <div className="mt-8 h-64 rounded-2xl bg-stone-200" />
          )}
        </div>
      </div>
    </div>
  );
};

export default TuitionForm;
