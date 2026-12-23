import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { toast } from "sonner";
import { errorMessage, Modal } from "../../components/dashboard/ui";
import { useCurrentToken } from "../../redux/features/auth/authSlice";
import {
  labelOf,
  REPORT_REASONS,
  TUITION_MODES,
  TUTOR_PREFERENCES,
  useApplyTuitionMutation,
  useGetTuitionQuery,
  useGetTuitionViewerQuery,
  useReportTuitionMutation,
} from "../../redux/features/tuition/tuitionApi";
import { useAppSelector } from "../../redux/hooks";
import { usePageMeta } from "../../utils/usePageMeta";
import { areaName, control, focus, MoneyWarning, OneChoice, payText, postTitle, primary, scheduleText, secondary, TutorFacts } from "./parts";

const ReportModal = ({ id, onClose }: { id: string; onClose: () => void }) => {
  const [reason, setReason] = useState("");
  const [detail, setDetail] = useState("");
  const [report, { isLoading }] = useReportTuitionMutation();
  const send = async () => {
    try {
      await report({ id, reason, detail: detail.trim() }).unwrap();
      toast.success("ধন্যবাদ। আমরা পোস্টটা দেখব।");
      onClose();
    } catch (error) {
      toast.error(errorMessage(error, "পাঠানো গেল না"));
    }
  };
  return (
    <Modal open onClose={onClose} title="পোস্ট রিপোর্ট করো" footer={<button type="button" disabled={!reason || isLoading} onClick={send} className={primary}>রিপোর্ট পাঠাও</button>}>
      <OneChoice options={REPORT_REASONS} value={reason} onChange={setReason} />
      <label className="mt-4 block text-base font-semibold text-stone-800">
        কী হয়েছে (ইচ্ছা হলে লেখো)
        <textarea rows={3} maxLength={300} value={detail} onChange={(e) => setDetail(e.target.value)} className={`${control} mt-2 !h-auto py-2 font-normal`} />
      </label>
    </Modal>
  );
};

const TuitionDetail = () => {
  const { id = "" } = useParams();
  const location = useLocation();
  const token = useAppSelector(useCurrentToken);
  const { data, isLoading, error, refetch } = useGetTuitionQuery(id);
  const viewer = useGetTuitionViewerQuery(id, { skip: !token });
  const [apply, { isLoading: applying }] = useApplyTuitionMutation();
  const [message, setMessage] = useState("");
  const [reporting, setReporting] = useState(false);
  const post = data?.data;
  const me = viewer.data?.data;
  const back = { from: location.pathname };

  usePageMeta(post ? `টিউটর চাই: ${postTitle(post)}` : "টিউশনি", undefined, undefined, { noindex: true });

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apply({ id, message: message.trim() }).unwrap();
      toast.success("আবেদন পাঠানো হয়েছে।");
    } catch (err) {
      toast.error(errorMessage(err, "আবেদন পাঠানো গেল না"));
    }
  };

  const action = () => {
    if (!post) return null;
    if (me?.mine) return <Link to={`/user/tuitions/${id}`} className={primary}>আবেদনগুলো দেখো</Link>;
    if (me?.applied) {
      return (
        <div>
          <p className="text-lg font-semibold text-emerald-700">তুমি আবেদন করেছ।</p>
          <p className="mb-4 mt-1 text-stone-700">তোমাকে বেছে নিলে “আমার টিউশনি” পাতায় নম্বর দেখতে পাবে।</p>
          <Link to="/user/tuitions" className={secondary}>আমার টিউশনি</Link>
        </div>
      );
    }
    if (!post.open) return <p className="text-lg font-semibold text-stone-800">এই টিউশনিতে আর আবেদন নেওয়া হচ্ছে না।</p>;
    if (!token) return <Link to="/login" state={back} className={primary}>আবেদন করতে লগইন করো</Link>;
    if (viewer.isError) return <button type="button" onClick={viewer.refetch} className={secondary}>আবার চেষ্টা করো</button>;
    if (!me) return <p className="text-stone-600">একটু দাঁড়াও...</p>;
    if (!me.profile) {
      return (
        <div>
          <p className="mb-4 text-stone-700">আবেদনের সাথে তোমার টিউটর প্রোফাইল যাবে। একবার বানালেই সব আবেদনে চলবে।</p>
          <Link to="/user/tutor-profile" state={back} className={primary}>টিউটর প্রোফাইল বানাও</Link>
        </div>
      );
    }
    if (post.tutorPreference !== "any" && post.tutorPreference !== me.profile.gender) {
      return <p className="text-lg font-semibold text-stone-800">এই পোস্টে {labelOf(TUTOR_PREFERENCES, post.tutorPreference)} টিউটর চাওয়া হয়েছে।</p>;
    }
    return (
      <form onSubmit={send} className="space-y-5">
        <div>
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-semibold text-stone-900">তোমার প্রোফাইল যাবে</h2>
            <Link to="/user/tutor-profile" state={back} className={`rounded font-semibold text-amber-700 hover:underline ${focus}`}>বদলাও</Link>
          </div>
          <div className="rounded-xl border border-stone-200 p-4">
            <p className="font-semibold text-stone-900">{me.profile.name}</p>
            <TutorFacts tutor={me.profile} />
          </div>
        </div>
        <label className="block text-lg font-semibold text-stone-900">
          দুই লাইনে লেখো কেন তুমি
          <textarea
            required
            minLength={10}
            maxLength={300}
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="যেমন: দুজন ৯ম শ্রেণির ছাত্রকে গণিত পড়াচ্ছি"
            className={`${control} mt-2 !h-auto py-2 font-normal`}
          />
        </label>
        <button type="submit" disabled={applying} className={`${primary} w-full sm:w-auto`}>{applying ? "পাঠানো হচ্ছে..." : "আবেদন করো"}</button>
      </form>
    );
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-2xl px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
        <Link to="/tuitions" className={`rounded font-semibold text-stone-600 hover:text-stone-900 ${focus}`}>সব টিউশনি</Link>
        {isLoading ? (
          <div className="mt-6 h-64 animate-pulse rounded-xl bg-stone-100 motion-reduce:animate-none" />
        ) : !post ? (
          <div className="mt-6">
            <h1 className="font-display text-3xl font-bold text-stone-900">{(error as { status?: number })?.status === 404 ? "পোস্টটা আর নেই" : "লোড করা গেল না"}</h1>
            <button type="button" onClick={refetch} className={`${secondary} mt-4`}>আবার চেষ্টা করো</button>
          </div>
        ) : (
          <>
            <p className="mt-6 text-stone-600">টিউটর চাই</p>
            <h1 className="break-words font-display text-3xl font-bold leading-tight text-stone-900 sm:text-4xl">{postTitle(post)}</h1>
            <dl className="mt-6 grid grid-cols-[6rem_1fr] gap-x-4 gap-y-3 text-lg">
              {[
                ["বেতন", payText(post.pay)],
                ["কোথায়", labelOf(TUITION_MODES, post.mode)],
                ...(post.area ? [["এলাকা", areaName(post.area)]] : []),
                ["সময়", scheduleText(post)],
                ["টিউটর", labelOf(TUTOR_PREFERENCES, post.tutorPreference)],
              ].map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-stone-500">{k}</dt>
                  <dd className="font-semibold text-stone-900">{v}</dd>
                </div>
              ))}
            </dl>
            {post.note && <p className="mt-5 whitespace-pre-line break-words text-lg leading-relaxed text-stone-700">{post.note}</p>}
            <div className="my-7"><MoneyWarning /></div>
            {action()}
            {!me?.mine && (
              <div className="mt-10 border-t border-stone-200 pt-4">
                {token ? (
                  <button type="button" onClick={() => setReporting(true)} className={`min-h-11 rounded font-semibold text-stone-600 underline hover:text-stone-900 ${focus}`}>এই পোস্ট রিপোর্ট করো</button>
                ) : (
                  <Link to="/login" state={back} className={`rounded font-semibold text-stone-600 underline hover:text-stone-900 ${focus}`}>রিপোর্ট করতে লগইন করো</Link>
                )}
              </div>
            )}
          </>
        )}
      </div>
      {reporting && <ReportModal id={id} onClose={() => setReporting(false)} />}
    </div>
  );
};

export default TuitionDetail;
