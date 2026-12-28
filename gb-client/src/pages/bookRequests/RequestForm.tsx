import { FormEvent, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import AreaSelects from "../../components/AreaSelects";
import { errorMessage } from "../../components/dashboard/ui";
import { container, pageTitle } from "../../components/ui/page";
import { bnNumber } from "../../i18n/labels";
import { MyRequest, REQUEST_KINDS, useGetMyBookRequestsQuery, useSaveBookRequestMutation } from "../../redux/features/bookRequest/bookRequestApi";
import { Area, getMyArea, setMyArea } from "../../utils/area";
import { usePageMeta } from "../../utils/usePageMeta";
import { control, Group, OneChoice, primary, Problem, secondary, showFirstProblem, toNumber } from "../tuitions/parts";

const Form = ({ start, title = "" }: { start?: MyRequest; title?: string }) => {
  const navigate = useNavigate();
  const [save, { isLoading }] = useSaveBookRequestMutation();
  const [form, setForm] = useState({
    title: start?.title ?? title,
    author: start?.author ?? "",
    kind: start?.kind ?? "",
    maxPrice: start ? String(start.maxPrice) : "",
    area: (start ? start.area : getMyArea()) as Area | null,
  });
  const [tried, setTried] = useState(false);
  // How many copies the shop already has, once the server has told us.
  const [available, setAvailable] = useState(0);
  const set = (patch: Partial<typeof form>) => {
    setAvailable(0);
    setForm((f) => ({ ...f, ...patch }));
  };

  const maxPrice = toNumber(form.maxPrice);
  const problems = {
    title: form.title.trim().length >= 3 ? "" : "বইয়ের নাম লেখো।",
    kind: form.kind ? "" : "কোন ধরনের বই, বলো।",
    maxPrice: maxPrice >= 20 ? "" : "কত টাকা পর্যন্ত দেবে, লেখো। কমপক্ষে ২০ টাকা।",
    area: form.area ? "" : "কোন জেলা, বলো।",
  };
  const error = (key: keyof typeof problems) => (tried ? problems[key] : "");

  const send = async (anyway: boolean) => {
    if (Object.values(problems).some(Boolean) || !form.area) {
      setTried(true);
      showFirstProblem();
      return;
    }
    const area = { district: form.area.district, ...(form.area.upazila && { upazila: form.area.upazila }) };
    try {
      const { data } = await save({
        id: start?._id,
        data: { title: form.title.trim(), author: form.author.trim(), kind: form.kind, maxPrice, area, ...(anyway && { anyway }) },
      }).unwrap();
      if (data.available) return setAvailable(data.available);
      if (!getMyArea()) setMyArea(form.area);
      toast.success("পোস্ট পেয়েছি। আমরা দেখে চালু করব।");
      navigate("/user/book-requests");
    } catch (err) {
      toast.error(errorMessage(err, "জমা দেওয়া গেল না"));
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    send(false);
  };

  return (
    <form onSubmit={submit} noValidate className="mt-8 space-y-7">
      <label className="block text-lg font-semibold text-stone-900">
        বইয়ের নাম
        <input value={form.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} placeholder="যেমন: উচ্চতর গণিত ২য় পত্র" aria-invalid={!!error("title")} className={`${control} mt-2 font-normal`} />
        <Problem text={error("title")} />
      </label>
      <label className="block text-lg font-semibold text-stone-900">
        লেখক বা সংস্করণ <span className="font-normal text-stone-600">(না দিলেও চলবে)</span>
        <input value={form.author} maxLength={100} onChange={(e) => set({ author: e.target.value })} className={`${control} mt-2 font-normal`} />
      </label>
      <Group label="কোন ধরনের বই?" error={error("kind")}><OneChoice options={REQUEST_KINDS} value={form.kind} onChange={(kind) => set({ kind })} /></Group>
      <label className="block text-lg font-semibold text-stone-900">
        সর্বোচ্চ কত টাকা দেবে?
        <input inputMode="numeric" value={form.maxPrice} onChange={(e) => set({ maxPrice: e.target.value })} placeholder="যেমন: ২৫০" aria-invalid={!!error("maxPrice")} className={`${control} mt-2 font-normal sm:max-w-xs`} />
        <Problem text={error("maxPrice")} />
        <span className="mt-2 block text-base font-normal text-stone-600">ডেলিভারি চার্জ আলাদা।</span>
      </label>
      <Group label="তুমি কোথায় থাকো?" error={error("area")} hint="সবাই শুধু জেলা আর উপজেলা দেখবে। তোমার নাম বা নম্বর দেখবে না।">
        <AreaSelects id="request-area" value={form.area} onChange={(area) => set({ area })} />
      </Group>

      {available > 0 ? (
        <div role="status" className="rounded-2xl border border-stone-300 bg-white p-5">
          <p className="text-lg font-bold text-stone-900">এই নামে {bnNumber(available)}টা বই এখনই পাওয়া যাচ্ছে</p>
          <p className="mt-1 text-base text-stone-600">আগে দেখে নাও, এটাই হয়তো খুঁজছ।</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link to={`/books?search=${encodeURIComponent(form.title.trim())}`} className={primary}>বইগুলো দেখো</Link>
            <button type="button" disabled={isLoading} onClick={() => send(true)} className={secondary}>এটা না, পোস্ট দাও</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={isLoading} className={primary}>{isLoading ? "জমা হচ্ছে..." : "পোস্ট দাও"}</button>
          <button type="button" onClick={() => navigate(-1)} className={secondary}>থাক</button>
        </div>
      )}
    </form>
  );
};

const RequestForm = () => {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { data, isLoading, isError, refetch } = useGetMyBookRequestsQuery(undefined, { skip: !id });
  const start = data?.data.asked.find((r) => r._id === id);
  usePageMeta("বই চেয়ে পোস্ট", undefined, undefined, { noindex: true });
  return (
    <div className="min-h-screen bg-stone-50">
      <div className={`${container} pb-20 pt-8 sm:pt-12`}>
        <div className="mx-auto max-w-2xl">
          <h1 className={pageTitle}>কোন বইটা লাগবে?</h1>
          <p className="mt-2 text-lg leading-relaxed text-stone-600">কেউ বইটা বেচতে দিলে তোমাকে ইমেইলে জানাব। কোনো টাকা লাগে না।</p>
          {!id ? (
            <Form title={(params.get("title") ?? "").slice(0, 120)} />
          ) : start ? (
            <Form key={id} start={start} />
          ) : isError ? (
            <button type="button" onClick={refetch} className={`${secondary} mt-6`}>লোড হয়নি, আবার চেষ্টা করো</button>
          ) : isLoading ? (
            <div className="mt-8 h-64 rounded-2xl bg-stone-200" />
          ) : (
            <Link to="/user/book-requests" className={`${secondary} mt-6`}>পোস্টটা নেই। আমার চাওয়া বই দেখো</Link>
          )}
        </div>
      </div>
    </div>
  );
};

export default RequestForm;
