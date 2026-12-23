import { useState } from "react";
import { Link } from "react-router-dom";
import { Presentation } from "lucide-react";
import { toast } from "sonner";
import { Badge, btn, ConfirmDialog, EmptyState, errorMessage, ErrorState, LoadingRows, PageHeader, Panel } from "../../components/dashboard/ui";
import { bnNumber } from "../../i18n/labels";
import {
  MyApplication,
  MyPost,
  useCloseTuitionMutation,
  useGetMyApplicationsQuery,
  useGetMyTuitionsQuery,
  useWithdrawTuitionMutation,
} from "../../redux/features/tuition/tuitionApi";
import { payText, placeText, postTitle, scheduleText } from "./parts";

const postState = (p: MyPost): { tone: "green" | "amber" | "red" | "stone"; label: string } => {
  if (p.status === "pending") return { tone: "amber", label: "আমরা দেখছি" };
  if (p.status === "rejected") return { tone: "red", label: "চালু হয়নি" };
  if (p.status === "closed") return { tone: "stone", label: "বন্ধ" };
  if (p.chosen) return { tone: "green", label: "টিউটর বেছে নিয়েছ" };
  return p.open ? { tone: "green", label: "চালু" } : { tone: "stone", label: "সময় শেষ" };
};
const APPLICATION_STATE: Record<MyApplication["state"], { tone: "green" | "amber" | "stone"; label: string }> = {
  waiting: { tone: "amber", label: "উত্তরের অপেক্ষায়" },
  chosen: { tone: "green", label: "তোমাকে বেছে নিয়েছে" },
  closed: { tone: "stone", label: "আর চালু নেই" },
};

const MyTuitions = () => {
  const posts = useGetMyTuitionsQuery(undefined, { refetchOnMountOrArgChange: true });
  const applied = useGetMyApplicationsQuery(undefined, { refetchOnMountOrArgChange: true });
  const [close, { isLoading: closing }] = useCloseTuitionMutation();
  const [withdraw, { isLoading: withdrawing }] = useWithdrawTuitionMutation();
  const [confirm, setConfirm] = useState<{ kind: "close" | "withdraw"; id: string } | null>(null);
  const mine = posts.data?.data ?? [];
  const applications = applied.data?.data.applications ?? [];
  const invites = applied.data?.data.invites ?? [];

  const act = async () => {
    if (!confirm) return;
    try {
      await (confirm.kind === "close" ? close(confirm.id) : withdraw(confirm.id)).unwrap();
      toast.success(confirm.kind === "close" ? "পোস্ট বন্ধ হয়েছে।" : "আবেদন তুলে নেওয়া হয়েছে।");
      setConfirm(null);
    } catch (error) {
      toast.error(errorMessage(error, "করা গেল না"));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="আমার টিউশনি"
        desc="তোমার পোস্ট আর তোমার আবেদন, দুটোই এখানে।"
        action={
          <>
            <Link to="/user/tutor-profile" className={btn.secondary}>টিউটর প্রোফাইল</Link>
            <Link to="/tuitions/new" className={btn.primary}>টিউটর চেয়ে পোস্ট</Link>
          </>
        }
      />

      {invites.length > 0 && (
        <Panel title="তোমাকে আবেদন করতে বলেছে" flush>
          <ul className="divide-y divide-stone-100">
            {invites.map((p) => (
              <li key={p._id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
                <div className="min-w-0">
                  <p className="font-semibold text-stone-900">{postTitle(p)}</p>
                  <p className="text-sm text-stone-600">{payText(p.pay)}, {placeText(p)}</p>
                </div>
                <Link to={`/tuitions/${p._id}`} className={btn.primary}>দেখো</Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title="আমার আবেদন" flush>
        {applied.isLoading ? (
          <LoadingRows rows={2} />
        ) : applied.isError ? (
          <ErrorState onRetry={applied.refetch} />
        ) : !applications.length ? (
          <EmptyState icon={Presentation} title="এখনো কোথাও আবেদন করোনি" action={<Link to="/tuitions" className={btn.primary}>টিউশনি খুঁজো</Link>} />
        ) : (
          <ul className="divide-y divide-stone-100">
            {applications.map((a) => (
              <li key={a._id} className="px-4 py-4 sm:px-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <Link to={`/tuitions/${a.post._id}`} className="min-w-0 font-semibold text-stone-900 hover:underline">{postTitle(a.post)}</Link>
                  <Badge tone={APPLICATION_STATE[a.state].tone}>{APPLICATION_STATE[a.state].label}</Badge>
                </div>
                <p className="mt-1 text-sm text-stone-600">{payText(a.post.pay)}, {placeText(a.post)}, {scheduleText(a.post)}</p>
                {a.poster && (
                  <p className="mt-3 rounded-xl bg-emerald-50 px-4 py-3 text-stone-800">
                    {a.poster.name}: <a href={`tel:${a.poster.contactNo}`} className="font-bold text-emerald-800 underline">{a.poster.contactNo}</a>
                    <span className="mt-1 block text-sm">প্রথম দেখা পরিবারের কারও সামনে বা খোলা জায়গায় করো। আগে টাকা দিও না।</span>
                  </p>
                )}
                <button type="button" onClick={() => setConfirm({ kind: "withdraw", id: a.post._id })} className={`${btn.secondary} mt-3`}>আবেদন তুলে নাও</button>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="আমার পোস্ট" flush>
        {posts.isLoading ? (
          <LoadingRows rows={2} />
        ) : posts.isError ? (
          <ErrorState onRetry={posts.refetch} />
        ) : !mine.length ? (
          <EmptyState icon={Presentation} title="কোনো পোস্ট নেই" desc="টিউটর লাগলে পোস্ট দাও। কোনো ফি নেই।" />
        ) : (
          <ul className="divide-y divide-stone-100">
            {mine.map((p) => {
              const state = postState(p);
              return (
                <li key={p._id} className="px-4 py-4 sm:px-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="min-w-0 font-semibold text-stone-900">{postTitle(p)}</p>
                    <Badge tone={state.tone}>{state.label}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-stone-600">{payText(p.pay)}, {placeText(p)}</p>
                  {p.status === "rejected" && <p className="mt-2 text-sm text-red-700">{p.rejectReason || "তথ্য ঠিক করে আবার জমা দাও।"}</p>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(p.applicants > 0 || p.status === "published") && (
                      <Link to={`/user/tuitions/${p._id}`} className={p.applicants ? btn.primary : btn.secondary}>{p.applicants ? `${bnNumber(p.applicants)}টি আবেদন দেখো` : "টিউটর ডাকো"}</Link>
                    )}
                    {!p.chosen && (
                      <Link to={`/tuitions/${p._id}/edit`} className={btn.secondary}>{p.status === "closed" || (p.status === "published" && !p.open) ? "আবার চালু করো" : "বদলাও"}</Link>
                    )}
                    {(p.status === "published" || p.status === "pending") && (
                      <button type="button" onClick={() => setConfirm({ kind: "close", id: p._id })} className={btn.secondary}>পোস্ট বন্ধ করো</button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={act}
        loading={closing || withdrawing}
        title={confirm?.kind === "close" ? "পোস্ট বন্ধ করবে?" : "আবেদন তুলে নেবে?"}
        desc={confirm?.kind === "close" ? "নতুন কেউ আর আবেদন করতে পারবে না। আগের আবেদনগুলো থাকবে।" : "আবেদনটা মুছে যাবে। তোমাকে বেছে নিয়ে থাকলে নম্বরও আর দেখা যাবে না।"}
        confirmLabel={confirm?.kind === "close" ? "বন্ধ করো" : "তুলে নাও"}
      />
    </div>
  );
};

export default MyTuitions;
