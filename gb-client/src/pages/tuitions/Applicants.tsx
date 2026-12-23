import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Users } from "lucide-react";
import { toast } from "sonner";
import { Badge, btn, ConfirmDialog, EmptyState, errorMessage, ErrorState, LoadingRows, PageHeader, Panel } from "../../components/dashboard/ui";
import { bnNumber } from "../../i18n/labels";
import { Applicant, useChooseTutorMutation, useCloseTuitionMutation, useGetApplicantsQuery } from "../../redux/features/tuition/tuitionApi";
import { payText, placeText, postTitle, TutorFacts } from "./parts";

const Applicants = () => {
  const { id = "" } = useParams();
  const { data, isLoading, isError, refetch } = useGetApplicantsQuery(id, { refetchOnMountOrArgChange: true });
  const [choose, { isLoading: choosing }] = useChooseTutorMutation();
  const [close, { isLoading: closing }] = useCloseTuitionMutation();
  const [picked, setPicked] = useState<Applicant | null>(null);
  const post = data?.data.post;
  const list = [...(data?.data.applicants ?? [])].sort((a, b) => Number(b.chosen) - Number(a.chosen));
  const someoneChosen = list.some((a) => a.chosen);
  const live = post?.status === "published";

  const run = async (job: () => Promise<unknown>, done: string) => {
    try {
      await job();
      toast.success(done);
    } catch (error) {
      toast.error(errorMessage(error, "করা গেল না"));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={data ? `${bnNumber(list.length)} জন আবেদন করেছে` : "আবেদন"}
        desc={post && `${postTitle(post)}, ${payText(post.pay)}, ${placeText(post)}`}
        action={<Link to="/user/tuitions" className={btn.secondary}>আমার টিউশনি</Link>}
      />
      <Panel flush>
        {isLoading ? (
          <LoadingRows rows={3} />
        ) : isError ? (
          <ErrorState onRetry={refetch} />
        ) : !list.length ? (
          <EmptyState icon={Users} title="এখনো কেউ আবেদন করেনি" desc="“টিউটর খুঁজো” তালিকা থেকে পছন্দের টিউটরকে ডাকতে পারো।" action={<Link to="/tuitions?view=tutors" className={btn.primary}>টিউটর খুঁজো</Link>} />
        ) : (
          <ul className="divide-y divide-stone-100">
            {list.map((a) => (
              <li key={a._id} className="px-4 py-5 sm:px-5">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold text-stone-900">{a.tutor.name}</h2>
                  {a.chosen && <Badge tone="green">বেছে নিয়েছ</Badge>}
                </div>
                <TutorFacts tutor={a.tutor} />
                <p className="mt-3 whitespace-pre-line break-words border-l-2 border-stone-200 pl-3 text-stone-800">{a.message}</p>
                {a.chosen ? (
                  <div className="mt-4">
                    {a.contactNo && (
                      <p className="rounded-xl bg-emerald-50 px-4 py-3 text-stone-800">
                        দুজনেই এখন একে অপরের নম্বর দেখতে পাচ্ছ: <a href={`tel:${a.contactNo}`} className="font-bold text-emerald-800 underline">{a.contactNo}</a>
                        <span className="mt-1 block text-sm">প্রথম দেখা পরিবারের কারও সামনে বা খোলা জায়গায় করো।</span>
                      </p>
                    )}
                    {live && (
                      <button type="button" disabled={choosing} onClick={() => run(() => choose({ id, applicationId: null }).unwrap(), "পোস্ট আবার চালু হয়েছে।")} className={`${btn.secondary} mt-3`}>
                        অন্য টিউটর নেব
                      </button>
                    )}
                  </div>
                ) : (
                  live && !someoneChosen && (
                    <button type="button" onClick={() => setPicked(a)} className={`${btn.primary} mt-4`}>বেছে নাও</button>
                  )
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {someoneChosen && live && (
        <button type="button" disabled={closing} onClick={() => run(() => close(id).unwrap(), "পোস্ট বন্ধ হয়েছে।")} className={btn.primary}>
          টিউটর পেয়ে গেছি, পোস্ট বন্ধ করো
        </button>
      )}
      <ConfirmDialog
        open={!!picked}
        onClose={() => setPicked(null)}
        onConfirm={async () => {
          if (picked) await run(() => choose({ id, applicationId: picked._id }).unwrap(), "নম্বর এখন দেখা যাচ্ছে।");
          setPicked(null);
        }}
        loading={choosing}
        danger={false}
        title={`${picked?.tutor.name ?? ""}-কে বেছে নেবে?`}
        desc="তোমরা দুজন একে অপরের মোবাইল নম্বর দেখতে পাবে। একবার দেখা নম্বর আর ফেরত নেওয়া যায় না।"
        confirmLabel="বেছে নাও"
      />
    </div>
  );
};

export default Applicants;
