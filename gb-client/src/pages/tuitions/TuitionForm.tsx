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
import { getMyArea } from "../../utils/area";
import { usePageMeta } from "../../utils/usePageMeta";
import { Agree, control, Group, ManyChoices, OneChoice, primary, secondary, toNumber } from "./parts";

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
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const pay = toNumber(form.pay);
    const problem = !form.classLevel
      ? "কোন শ্রেণি, বেছে নাও।"
      : !form.subjects.length
        ? "অন্তত একটা বিষয় বেছে নাও।"
        : form.mode !== "online" && !form.area
          ? "জেলা বেছে নাও।"
          : !(pay >= 300)
            ? "মাসে কত বেতন দেবে লেখো।"
            : !form.guardianOrAdult
              ? "নিচের ঘরে টিক দাও।"
              : "";
    if (problem) return void toast.error(problem);
    const data: PostInput = { ...form, pay, note: form.note.trim(), area: form.mode === "online" ? null : form.area };
    try {
      await save({ id, data }).unwrap();
      toast.success("পোস্ট জমা হয়েছে। আমরা দেখে চালু করব।");
      navigate("/user/tuitions");
    } catch (error) {
      toast.error(errorMessage(error, "জমা দেওয়া গেল না"));
    }
  };

  return (
    <form onSubmit={submit} className="mt-8 space-y-7">
      <Group label="কোন শ্রেণি"><OneChoice options={TUITION_CLASSES} value={form.classLevel} onChange={(classLevel) => set({ classLevel })} /></Group>
      <Group label="কোন বিষয়"><ManyChoices options={TUITION_SUBJECTS} value={form.subjects} onChange={(subjects) => set({ subjects })} /></Group>
      <Group label="কোথায় পড়াবে"><OneChoice options={TUITION_MODES} value={form.mode} onChange={(mode) => set({ mode })} /></Group>
      {form.mode !== "online" && (
        <div>
          <AreaSelects id="tuition-area" value={form.area} onChange={(area) => set({ area })} />
          <p className="mt-1.5 text-sm text-stone-600">বাসার ঠিকানা লিখো না। বেছে নেওয়া টিউটরকে ফোনে জানিও।</p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <label className="text-base font-semibold text-stone-800">
          সপ্তাহে কত দিন
          <select value={form.daysPerWeek} onChange={(e) => set({ daysPerWeek: Number(e.target.value) })} className={`${control} mt-2 font-normal`}>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{bnNumber(n)} দিন</option>)}
          </select>
        </label>
        <label className="text-base font-semibold text-stone-800">
          মাসে বেতন (টাকা)
          <input required inputMode="numeric" value={form.pay} onChange={(e) => set({ pay: e.target.value })} placeholder="৫০০০" className={`${control} mt-2 font-normal`} />
        </label>
      </div>
      <Group label="কখন পড়াবে"><OneChoice options={TUITION_TIMES} value={form.time} onChange={(time) => set({ time })} /></Group>
      <Group label="কেমন টিউটর চাও"><OneChoice options={TUTOR_PREFERENCES} value={form.tutorPreference} onChange={(v) => set({ tutorPreference: v as TutorPreference })} /></Group>
      <label className="block text-base font-semibold text-stone-800">
        আর কিছু বলতে চাও? (ইচ্ছা হলে)
        <textarea rows={3} maxLength={300} value={form.note} onChange={(e) => set({ note: e.target.value })} className={`${control} mt-2 !h-auto py-2 font-normal`} />
      </label>
      <label className="block text-base font-semibold text-stone-800">
        মোবাইল নম্বর
        <input required type="tel" autoComplete="tel" value={form.contactNo} onChange={(e) => set({ contactNo: e.target.value })} placeholder="01XXXXXXXXX" className={`${control} mt-2 font-normal`} />
        <span className="mt-1.5 block text-sm font-normal text-stone-600">তুমি যাকে বেছে নেবে সে দেখবে। পোস্ট যাচাই করতে আমরাও দেখব।</span>
      </label>
      <Agree checked={form.guardianOrAdult} onChange={(guardianOrAdult) => set({ guardianOrAdult })}>
        আমি শিক্ষার্থীর অভিভাবক, অথবা আমার বয়স ১৮ বা তার বেশি।
      </Agree>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={isLoading} className={primary}>{isLoading ? "জমা হচ্ছে..." : "পোস্ট জমা দাও"}</button>
        <button type="button" onClick={() => navigate(-1)} className={secondary}>বাদ দাও</button>
      </div>
    </form>
  );
};

const TuitionForm = () => {
  const { id } = useParams();
  const { data, isError, refetch } = useGetOwnTuitionQuery(id ?? "", { skip: !id, refetchOnMountOrArgChange: true });
  usePageMeta("টিউটর চেয়ে পোস্ট", undefined, undefined, { noindex: true });
  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-2xl px-4 pb-20 pt-10 sm:px-6 sm:pt-14">
        <h1 className="font-display text-3xl font-bold text-stone-900 sm:text-4xl">{id ? "পোস্ট বদলাও" : "টিউটর চেয়ে পোস্ট"}</h1>
        <p className="mt-2 text-lg text-stone-600">জমা দিলে আমরা দেখে চালু করব। কোনো ফি নেই।</p>
        {!id ? (
          <Form />
        ) : data ? (
          <Form key={id} id={id} start={data.data} />
        ) : isError ? (
          <button type="button" onClick={refetch} className={`${secondary} mt-6`}>লোড হয়নি, আবার চেষ্টা করো</button>
        ) : (
          <div className="mt-8 h-64 animate-pulse rounded-xl bg-stone-100 motion-reduce:animate-none" />
        )}
      </div>
    </div>
  );
};

export default TuitionForm;
