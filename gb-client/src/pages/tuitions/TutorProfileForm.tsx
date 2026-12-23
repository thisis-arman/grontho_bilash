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
import { Agree, control, Group, ManyChoices, OneChoice, primary, toNumber } from "./parts";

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
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = !form.gender
      ? "নারী না পুরুষ, বেছে নাও।"
      : !form.classes.length || !form.subjects.length || !form.modes.length
        ? "শ্রেণি, বিষয় আর কোথায় পড়াবে, তিনটাই বেছে নাও।"
        : !form.area
          ? "জেলা বেছে নাও।"
          : !form.adult
            ? "বয়সের ঘরে টিক দাও।"
            : "";
    if (problem) return void toast.error(problem);
    try {
      await save({ ...form, about: form.about.trim(), experienceYears: toNumber(form.experienceYears) || 0 } as ProfileInput).unwrap();
      toast.success("প্রোফাইল সেভ হয়েছে।");
      navigate(from?.startsWith("/tuitions/") ? from : "/user/tuitions");
    } catch (error) {
      toast.error(errorMessage(error, "সেভ করা গেল না"));
    }
  };

  const text = (key: "institution" | "department" | "level", label: string, placeholder: string, max: number) => (
    <label className="block text-base font-semibold text-stone-800">
      {label}
      <input required maxLength={max} value={form[key]} onChange={(e) => set({ [key]: e.target.value })} placeholder={placeholder} className={`${control} mt-2 font-normal`} />
    </label>
  );

  return (
    <form onSubmit={submit} className="max-w-2xl space-y-7">
      {start?.status === "rejected" && start.listed && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-red-800">প্রোফাইল তালিকায় ওঠেনি{start.rejectReason ? `: ${start.rejectReason}` : "।"} ঠিক করে আবার সেভ করো।</p>
      )}
      <Group label="তুমি" hint="কিছু পোস্টে নারী বা পুরুষ টিউটর চাওয়া হয়। না বললে সেগুলোতে আবেদন করা যাবে না।">
        <OneChoice options={GENDERS} value={form.gender} onChange={(gender) => set({ gender })} />
      </Group>
      <div className="grid gap-4 sm:grid-cols-2">
        {text("institution", "প্রতিষ্ঠান", "যেমন: চট্টগ্রাম কলেজ", 100)}
        {text("department", "বিভাগ", "যেমন: গণিত", 80)}
        {text("level", "কোন বর্ষে বা কী পাস", "যেমন: অনার্স ৩য় বর্ষ", 60)}
        <label className="block text-base font-semibold text-stone-800">
          কত বছর পড়াচ্ছ
          <input inputMode="numeric" value={form.experienceYears} onChange={(e) => set({ experienceYears: e.target.value })} placeholder="নতুন হলে ০" className={`${control} mt-2 font-normal`} />
        </label>
      </div>
      <Group label="কোন শ্রেণি পড়াবে"><ManyChoices options={TUITION_CLASSES} value={form.classes} onChange={(classes) => set({ classes })} /></Group>
      <Group label="কোন বিষয় পড়াবে"><ManyChoices options={TUITION_SUBJECTS} value={form.subjects} onChange={(subjects) => set({ subjects })} /></Group>
      <Group label="কোথায় পড়াবে"><ManyChoices options={TUITION_MODES} value={form.modes} onChange={(modes) => set({ modes })} /></Group>
      <AreaSelects id="tutor-area" value={form.area} onChange={(area) => set({ area })} />
      <label className="block text-base font-semibold text-stone-800">
        নিজের কথা (ইচ্ছা হলে)
        <textarea rows={3} maxLength={400} value={form.about} onChange={(e) => set({ about: e.target.value })} className={`${control} mt-2 !h-auto py-2 font-normal`} />
      </label>
      <label className="block text-base font-semibold text-stone-800">
        মোবাইল নম্বর
        <input required type="tel" autoComplete="tel" value={form.contactNo} onChange={(e) => set({ contactNo: e.target.value })} placeholder="01XXXXXXXXX" className={`${control} mt-2 font-normal`} />
        <span className="mt-1.5 block text-sm font-normal text-stone-600">যে তোমাকে বেছে নেবে সে দেখবে। প্রোফাইল যাচাই করতে আমরাও দেখব।</span>
      </label>
      <Agree checked={form.listed} onChange={(listed) => set({ listed })}>
        “টিউটর খুঁজো” তালিকায় আমাকে দেখাও। সবাই আমার নাম, প্রতিষ্ঠান আর এলাকা দেখতে পাবে, নম্বর নয়।
      </Agree>
      <Agree checked={form.adult} onChange={(adult) => set({ adult })}>আমার বয়স ১৮ বা তার বেশি।</Agree>
      <button type="submit" disabled={isLoading} className={primary}>{isLoading ? "সেভ হচ্ছে..." : "প্রোফাইল সেভ করো"}</button>
    </form>
  );
};

const TutorProfileForm = () => {
  const { data, isLoading, isError, refetch } = useGetMyTutorProfileQuery(undefined, { refetchOnMountOrArgChange: true });
  return (
    <div>
      <PageHeader title="টিউটর প্রোফাইল" desc="টিউশনিতে আবেদন করলে এই প্রোফাইলটা যাবে।" />
      <Panel>{isLoading ? <LoadingRows rows={4} /> : isError ? <ErrorState onRetry={refetch} /> : <Form start={data?.data ?? null} />}</Panel>
    </div>
  );
};

export default TutorProfileForm;
