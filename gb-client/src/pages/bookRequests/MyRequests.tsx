import { useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen } from "lucide-react";
import { toast } from "sonner";
import { Badge, btn, ConfirmDialog, EmptyState, errorMessage, ErrorState, LoadingRows, PageHeader, Panel } from "../../components/dashboard/ui";
import { bnNumber, conditionLabel, taka } from "../../i18n/labels";
import { JoinedRequest, MyRequest, Offer, useCloseBookRequestMutation, useGetMyBookRequestsQuery, useJoinBookRequestMutation } from "../../redux/features/bookRequest/bookRequestApi";
import { areaName } from "../tuitions/parts";
import { peopleText, priceText } from "./parts";

const stateOf = (r: MyRequest): { tone: "green" | "amber" | "red" | "stone"; label: string } => {
  if (r.status === "pending") return { tone: "amber", label: "আমরা দেখছি" };
  if (r.status === "rejected") return { tone: "red", label: "চালু হয়নি" };
  if (r.status === "closed") return { tone: "stone", label: "বন্ধ" };
  return r.open ? { tone: "green", label: "চালু" } : { tone: "stone", label: "সময় শেষ" };
};

const Offers = ({ offers }: { offers: Offer[] }) =>
  offers.length ? (
    <ul className="mt-3 divide-y divide-stone-200 rounded-xl bg-stone-50 px-4">
      {offers.map((o) => (
        <li key={o._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="break-words font-semibold text-stone-900">{o.title}</p>
            <p className="text-base text-stone-700">{[taka(o.price), conditionLabel(o.condition), areaName(o.area)].filter(Boolean).join(", ")}</p>
          </div>
          <Link to={`/products/${o.slug}`} className={btn.primary}>বইটা দেখো</Link>
        </li>
      ))}
    </ul>
  ) : null;

const Row = ({ request, children, badge }: { request: JoinedRequest; children: React.ReactNode; badge?: React.ReactNode }) => (
  <li className="px-4 py-4 sm:px-5">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <p className="min-w-0 break-words text-lg font-semibold text-stone-900">{request.title}</p>
      {badge}
    </div>
    <p className="text-base text-stone-600">{[request.author, priceText(request), peopleText(request.people)].filter(Boolean).join(", ")}</p>
    {children}
  </li>
);

const MyRequests = () => {
  const { data, isLoading, isError, refetch } = useGetMyBookRequestsQuery(undefined, { refetchOnMountOrArgChange: true });
  const [close, { isLoading: closing }] = useCloseBookRequestMutation();
  const [join, { isLoading: leaving }] = useJoinBookRequestMutation();
  const [closingId, setClosingId] = useState<string | null>(null);
  const asked = data?.data.asked ?? [];
  const joined = data?.data.joined ?? [];
  const closingPost = asked.find((r) => r._id === closingId);
  const others = closingPost?.open ? closingPost.people - 1 : 0;

  const act = async (work: Promise<unknown>, done: string) => {
    try {
      await work;
      toast.success(done);
      setClosingId(null);
    } catch (error) {
      toast.error(errorMessage(error, "করা গেল না"));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="আমার চাওয়া বই" desc="বই পাওয়া গেলে এখানে দেখাবে, ইমেইলেও জানাব।" action={<Link to="/book-requests/new" className={btn.primary}>আরেকটা বই চাও</Link>} />
      <Panel flush>
        {isLoading ? (
          <LoadingRows rows={3} />
        ) : isError ? (
          <ErrorState onRetry={refetch} />
        ) : !asked.length ? (
          <EmptyState icon={BookOpen} title="এখনো কোনো বই চাওনি" desc="যে বই পাচ্ছ না, তার নাম দিয়ে পোস্ট দাও।" />
        ) : (
          <ul className="divide-y divide-stone-200">
            {asked.map((r) => {
              const state = stateOf(r);
              return (
                <Row key={r._id} request={r} badge={<Badge tone={state.tone}>{state.label}</Badge>}>
                  {r.status === "rejected" && <p className="mt-2 text-base text-red-700">{r.rejectReason}</p>}
                  <Offers offers={r.offers} />
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(r.status === "pending" || r.open) && (
                      <button type="button" onClick={() => setClosingId(r._id)} className={btn.secondary}>{r.offers.length ? "বই পেয়ে গেছি" : "পোস্ট বন্ধ করো"}</button>
                    )}
                    {r.open && <Link to={`/book-requests/${r._id}`} className={btn.secondary}>শেয়ার করো</Link>}
                    {(r.status === "pending" || r.status === "rejected") && <Link to={`/book-requests/${r._id}/edit`} className={btn.secondary}>{r.status === "rejected" ? "ঠিক করে আবার দাও" : "বদলাও"}</Link>}
                    {(r.status === "closed" || (r.status === "published" && !r.open)) && <Link to={`/book-requests/new?title=${encodeURIComponent(r.title)}`} className={btn.secondary}>আবার চাও</Link>}
                  </div>
                </Row>
              );
            })}
          </ul>
        )}
      </Panel>

      {joined.length > 0 && (
        <Panel title="এগুলো আমারও লাগবে" flush>
          <ul className="divide-y divide-stone-200">
            {joined.map((r) => (
              <Row key={r._id} request={r} badge={r.open ? undefined : <Badge tone="stone">বন্ধ</Badge>}>
                <Offers offers={r.offers} />
                <button type="button" disabled={leaving} onClick={() => act(join({ id: r._id, on: false }).unwrap(), "তোমার নাম সরিয়ে নিলাম।")} className={`${btn.secondary} mt-3`}>আর লাগবে না</button>
              </Row>
            ))}
          </ul>
        </Panel>
      )}

      <ConfirmDialog
        open={!!closingId}
        onClose={() => setClosingId(null)}
        onConfirm={() => closingId && act(close(closingId).unwrap(), others ? "তোমার নাম সরিয়ে নিলাম।" : "পোস্ট বন্ধ হয়েছে।")}
        loading={closing}
        title={others ? "তোমার আর লাগবে না?" : "পোস্ট বন্ধ করবে?"}
        desc={others ? `তোমার নাম সরে যাবে। আরও ${bnNumber(others)} জনের বইটা লাগবে, তাই পোস্ট চালু থাকবে।` : "পোস্টটা আর কেউ দেখবে না। পরে লাগলে আবার চাইতে পারবে।"}
        confirmLabel={others ? "আমার নাম সরাও" : "বন্ধ করো"}
      />
    </div>
  );
};

export default MyRequests;
