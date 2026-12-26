import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import AreaSelects from "../../components/AreaSelects";
import { errorMessage, ErrorState, LoadingRows, PageHeader, Panel } from "../../components/dashboard/ui";
import {
  MyTutorProfile,
  ProfileInput,
  TUITION_CLASSES,
  TUITION_MODES,
  TUITION_SUBJECTS,
  useGetMyTutorProfileQuery,
  useSaveTutorProfileMutation,
} from "../../redux/features/tuition/tuitionApi";
import { getMyArea } from "../../utils/area";
import { Agree, control, Group, ManyChoices, OneChoice, phoneProblem, primary, Problem, showFirstProblem, toNumber } from "./parts";

const GENDERS = [
  { value: "female", bn: "নারী" },
  { value: "male", bn: "পুরুষ" },
  { value: "unsaid", bn: "বলতে চাই না" },
];

const Form = ({ start }: { start: MyTutorProfile | null }) => {
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const [save, { isLoading }] = useSaveTutorProfileMutation();
  const [form, setForm] = useState({
    gender: (start?.gender ?? "") as string,
    institution: start?.institution ?? "",
    department: start?.department ?? "",
    level: start?.level ?? "",
    experienceYears: start ? String(start.experienceYears) : "",
    classes: start?.classes ?? [],
    subjects: start?.subjects ?? [],
    modes: start?.modes ?? [],
    area: start?.area ?? getMyArea(),
    about: start?.about ?? "",
    contactNo: start?.contactNo ?? "",
    listed: start?.listed ?? false,
    adult: false,
  });
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const need = (value: string) => (value.trim() ? "" : "এটা লেখো।");
  const problems = {
    gender: form.gender ? "" : "একটা বেছে নাও।",
    institution: need(form.institution),
    department: need(form.department),
    level: need(form.level),
    classes: form.classes.length ? "" : "অন্তত একটা ক্লাস লাগবে।",
    subjects: form.subjects.length ? "" : "অন্তত একটা সাবজেক্ট লাগবে।",
    modes: form.modes.length ? "" : "কোথায় পড়াবে, বলো।",
    area: form.area ? "" : "কোন জেলা, বলো।",
    contactNo: phoneProblem(form.contactNo),
    adult: form.adult ? "" : "এখানে টিক দাও।",
  };
  const error = (key: keyof typeof problems) => (tried ? problems[key] : "");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (Object.values(problems).some(Boolean)) {
      setTried(true);
      showFirstProblem();
      return;
    }
    try {
      await save({ ...form, about: form.about.trim(), experienceYears: toNumber(form.experienceYears) || 0 } as ProfileInput).unwrap();
      toast.success("প্রোফাইল সেভ হয়েছে।");
      navigate(from?.startsWith("/tuitions/") ? from : "/user/tuitions");
    } catch (error) {
      toast.error(errorMessage(error, "সেভ করা গেল না"));
    }
  };

  const text = (key: "institution" | "department" | "level", label: string, placeholder: string, max: number) => (
    <label className="block text-lg font-semibold text-stone-900">
      {label}
      <input maxLength={max} value={form[key]} onChange={(e) => set({ [key]: e.target.value })} placeholder={placeholder} aria-invalid={!!error(key)} className={`${control} mt-2 font-normal`} />
      <Problem text={error(key)} />
    </label>
  );

  return (
    <form onSubmit={submit} noValidate className="max-w-2xl space-y-7">
      {start?.status === "rejected" && start.listed && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-red-800">প্রোফাইল লিস্টে ওঠেনি{start.rejectReason ? `: ${start.rejectReason}` : "।"} ঠিক করে আবার সেভ করো।</p>
      )}
      <Group label="তুমি নারী না পুরুষ?" error={error("gender")} hint="কেউ কেউ শুধু নারী বা শুধু পুরুষ টিউটর চায়। না বললে ওগুলোতে আবেদন করতে পারবে না।">
        <OneChoice options={GENDERS} value={form.gender} onChange={(gender) => set({ gender })} />
      </Group>
      <div className="grid gap-4 sm:grid-cols-2">
        {text("institution", "কোথায় পড়ো বা পড়েছ?", "যেমন: চট্টগ্রাম কলেজ", 100)}
        {text("department", "কোন ডিপার্টমেন্ট?", "যেমন: গণিত", 80)}
        {text("level", "কোন ইয়ারে, বা কী পাস?", "যেমন: অনার্স ৩য় বর্ষ", 60)}
        <label className="block text-lg font-semibold text-stone-900">
          কত বছর ধরে পড়াচ্ছ?
          <input inputMode="numeric" value={form.experienceYears} onChange={(e) => set({ experienceYears: e.target.value })} placeholder="নতুন হলে ০" className={`${control} mt-2 font-normal`} />
        </label>
      </div>
      <Group label="কোন কোন ক্লাস পড়াবে?" error={error("classes")}><ManyChoices options={TUITION_CLASSES} value={form.classes} onChange={(classes) => set({ classes })} /></Group>
      <Group label="কোন কোন সাবজেক্ট?" error={error("subjects")}><ManyChoices options={TUITION_SUBJECTS} value={form.subjects} onChange={(subjects) => set({ subjects })} /></Group>
      <Group label="কোথায় পড়াবে?" error={error("modes")}><ManyChoices options={TUITION_MODES} value={form.modes} onChange={(modes) => set({ modes })} /></Group>
      <div>
        <AreaSelects id="tutor-area" value={form.area} onChange={(area) => set({ area })} />
        <Problem text={error("area")} />
      </div>
      <label className="block text-lg font-semibold text-stone-900">
        নিজের সম্পর্কে কিছু বলবে? (না লিখলেও চলবে)
        <textarea rows={3} maxLength={400} value={form.about} onChange={(e) => set({ about: e.target.value })} className={`${control} mt-2 !h-auto py-2 font-normal`} />
      </label>
      <label className="block text-lg font-semibold text-stone-900">
        মোবাইল নম্বর
        <input type="tel" autoComplete="tel" value={form.contactNo} onChange={(e) => set({ contactNo: e.target.value })} placeholder="01XXXXXXXXX" aria-invalid={!!error("contactNo")} className={`${control} mt-2 font-normal`} />
        <Problem text={error("contactNo")} />
        <span className="mt-2 block text-base font-normal text-stone-600">সবাই দেখবে না। শুধু যে তোমাকে বেছে নেবে সে দেখবে, আর প্রোফাইল দেখার সময় আমরা।</span>
      </label>
      <Agree checked={form.listed} onChange={(listed) => set({ listed })}>
        টিউটরদের লিস্টে আমাকে দেখাও। সবাই আমার নাম, কোথায় পড়ি আর এলাকা দেখবে, নম্বর দেখবে না।
      </Agree>
      <div>
        <Agree checked={form.adult} onChange={(adult) => set({ adult })}>আমার বয়স ১৮ বা তার বেশি।</Agree>
        <Problem text={error("adult")} />
      </div>
      <button type="submit" disabled={isLoading} className={primary}>{isLoading ? "সেভ হচ্ছে..." : "প্রোফাইল সেভ করো"}</button>
    </form>
  );
};

const TutorProfileForm = () => {
  const { data, isLoading, isError, refetch } = useGetMyTutorProfileQuery(undefined, { refetchOnMountOrArgChange: true });
  return (
    <div>
      <PageHeader title="টিউটর প্রোফাইল" desc="আবেদন করলে এটাই ওরা দেখবে।" />
      <Panel>{isLoading ? <LoadingRows rows={4} /> : isError ? <ErrorState onRetry={refetch} /> : <Form start={data?.data ?? null} />}</Panel>
    </div>
  );
};

export default TutorProfileForm;
