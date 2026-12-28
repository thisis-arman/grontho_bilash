import { Link, useParams } from "react-router-dom";
import { ChevronLeft, Facebook, Link2 } from "lucide-react";
import { toast } from "sonner";
import { backLink, container, pageTitle } from "../../components/ui/page";
import { formatDateBn } from "../../components/dashboard/ui";
import { labelOf } from "../../redux/features/tuition/tuitionApi";
import { REQUEST_KINDS, useGetBookRequestQuery } from "../../redux/features/bookRequest/bookRequestApi";
import { SITE_URL, usePageMeta } from "../../utils/usePageMeta";
import { areaName, primary, secondary } from "../tuitions/parts";
import { peopleText, priceText, RequestActions, useMyRequests } from "./parts";

const RequestDetail = () => {
  const { id = "" } = useParams();
  const { data, isLoading, error, refetch } = useGetBookRequestQuery(id);
  const mine = useMyRequests();
  const request = data?.data;
  const missing = (error as { status?: number } | undefined)?.status === 404;
  usePageMeta(request ? `বই চাই: ${request.title}` : "বই চাই", undefined, undefined, { noindex: true });

  const url = `${SITE_URL}/book-requests/${id}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("লিংক কপি হয়েছে।");
    } catch {
      toast.error("কপি হলো না");
    }
  };

  return (
    <div className="min-h-screen bg-stone-50">
      <div className={`${container} pb-20 pt-3 sm:pt-6`}>
        <Link to="/book-requests" className={backLink}><ChevronLeft size={18} aria-hidden="true" /> সব পোস্ট</Link>
        {isLoading ? (
          <div className="mt-6 h-64 rounded-2xl bg-stone-200" />
        ) : !request ? (
          <div className="mt-6">
            <h1 className="font-display text-3xl font-bold text-stone-900">{missing ? "পোস্টটা আর নেই" : "লোড হলো না"}</h1>
            {missing ? <Link to="/book-requests" className={`${primary} mt-4`}>অন্য পোস্ট দেখো</Link> : <button type="button" onClick={refetch} className={`${secondary} mt-4`}>আবার চেষ্টা করো</button>}
          </div>
        ) : (
          <div className="max-w-3xl">
            <h1 className={`${pageTitle} mt-1`}>{request.title}</h1>
            {request.author && <p className="mt-2 break-words text-xl text-stone-600">{request.author}</p>}
            <dl className="mt-5 grid grid-cols-[6rem_1fr] gap-x-4 gap-y-2 text-lg">
              {[
                ["দাম", priceText(request)],
                ["এলাকা", areaName(request.area)],
                ["কার লাগবে", peopleText(request.people)],
                ["ধরন", labelOf(REQUEST_KINDS, request.kind)],
                ["কবে চেয়েছে", formatDateBn(request.publishedAt ?? undefined)],
              ].map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-stone-600">{k}</dt>
                  <dd className="font-semibold text-stone-900">{v}</dd>
                </div>
              ))}
            </dl>
            {request.open ? (
              <>
                <div className="mt-7"><RequestActions request={request} mine={mine} /></div>
                <section className="mt-10 border-t border-stone-200 pt-6">
                  <h2 className="text-lg font-bold text-stone-900">আরও লোককে জানাও</h2>
                  <p className="mt-1 text-base text-stone-600">তোমার কলেজ বা ডিপার্টমেন্টের গ্রুপে দিলে বইটা তাড়াতাড়ি মিলতে পারে।</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer" className={`${secondary} gap-2`}>
                      <Facebook size={18} aria-hidden="true" /> ফেসবুকে শেয়ার করো
                    </a>
                    <button type="button" onClick={copy} className={`${secondary} gap-2`}><Link2 size={18} aria-hidden="true" /> লিংক কপি করো</button>
                  </div>
                </section>
              </>
            ) : (
              <p className="mt-7 text-lg font-semibold text-stone-800">এই পোস্টটা বন্ধ হয়ে গেছে।</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default RequestDetail;
