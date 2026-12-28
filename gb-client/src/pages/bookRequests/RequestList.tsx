import { FormEvent, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import { chip, container, inputClass, pageTitle, sectionTitle } from "../../components/ui/page";
import { bnNumber } from "../../i18n/labels";
import { REQUEST_KINDS, useGetBookRequestsQuery } from "../../redux/features/bookRequest/bookRequestApi";
import { useMyArea } from "../../utils/area";
import { staticMeta, usePageMeta } from "../../utils/usePageMeta";
import MyAreaBar from "../books/MyAreaBar";
import { areaName, primary, secondary } from "../tuitions/parts";
import { peopleText, priceText, RequestActions, useMyRequests } from "./parts";

const HOW = [
  "বইয়ের নাম আর কত টাকা দিতে পারবে, লিখে পোস্ট দাও।",
  "আমরা দেখে চালু করব। একই বই অন্যদের লাগলে তারাও নাম দেবে।",
  "কেউ বইটা বেচতে দিলে তোমাকে ইমেইল করব। দেখে পছন্দ হলে অর্ডার করো।",
];

const RequestList = () => {
  const [params, setParams] = useSearchParams();
  const search = params.get("search") ?? "";
  const kind = params.get("kind") ?? "";
  const home = useMyArea();
  const near = !!home && params.get("near") === "1";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [typed, setTyped] = useState(search);
  useEffect(() => setTyped(search), [search]);
  const mine = useMyRequests();

  usePageMeta(...staticMeta("/book-requests"));

  const { data, isLoading, isFetching, isError, refetch } = useGetBookRequestsQuery({
    search,
    kind,
    page,
    within: near ? "district" : "",
    district: home?.district,
    upazila: home?.upazila,
  });
  const requests = data?.data.data ?? [];
  const meta = data?.data.meta;
  const narrowed = !!(search || kind || near);
  const askLink = `/book-requests/new${search ? `?title=${encodeURIComponent(search)}` : ""}`;

  const go = (next: Record<string, string>) => {
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        p.delete("page");
        for (const [key, value] of Object.entries(next)) {
          if (value) p.set(key, value);
          else p.delete(key);
        }
        return p;
      },
      { replace: !next.page }
    );
    if (next.page) window.scrollTo({ top: 0 });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    go({ search: typed.trim() });
  };

  return (
    <div className="min-h-screen bg-stone-50">
      <div className={`${container} pb-20 pt-8 sm:pt-12`}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className={pageTitle}>বই চাই</h1>
            <p className="mt-2 max-w-2xl text-lg leading-relaxed text-stone-600">যে বইটা খুঁজে পাচ্ছ না, লিখে রাখো। যার কাছে আছে, সে জানাবে।</p>
          </div>
          <Link to={askLink} className={`${primary} w-full sm:w-auto`}>বই চেয়ে পোস্ট দাও</Link>
        </div>

        <form onSubmit={submit} role="search" className="mt-6 flex max-w-2xl gap-2">
          <input type="search" aria-label="বইয়ের নাম" placeholder="বইয়ের নাম দিয়ে খুঁজো" maxLength={100} value={typed} onChange={(e) => setTyped(e.target.value)} className={`${inputClass} min-w-0`} />
          <button type="submit" aria-label="খুঁজো" className={`${secondary} flex-shrink-0 !px-4`}><Search size={20} aria-hidden="true" /></button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="কোন ধরনের বই">
          <button type="button" aria-pressed={!kind} onClick={() => go({ kind: "" })} className={chip(!kind)}>সব</button>
          {REQUEST_KINDS.map((k) => (
            <button key={k.value} type="button" aria-pressed={kind === k.value} onClick={() => go({ kind: kind === k.value ? "" : k.value })} className={chip(kind === k.value)}>{k.bn}</button>
          ))}
          {home && <button type="button" aria-pressed={near} onClick={() => go({ near: near ? "" : "1" })} className={chip(near)}>শুধু আমার জেলা</button>}
        </div>
        <div className="mt-4"><MyAreaBar hint="তোমার জেলার পোস্ট আগে দেখাব।" action="কাছেরগুলো দেখাও" /></div>

        <div className={`transition-opacity ${isFetching && !isLoading ? "opacity-50" : ""}`} aria-live="polite" aria-busy={isFetching}>
          {isLoading ? (
            <div className="space-y-4">{[0, 1, 2].map((n) => <div key={n} className="h-28 rounded-2xl bg-stone-200" />)}</div>
          ) : isError ? (
            <div>
              <p className="text-lg text-stone-700">লোড হলো না। নেট ঠিক আছে তো?</p>
              <button type="button" onClick={refetch} className={`${primary} mt-4`}>আবার চেষ্টা করো</button>
            </div>
          ) : !requests.length ? (
            <div className="border-t border-stone-200 pt-6">
              <p className="break-words font-display text-2xl font-bold text-stone-900">{search ? `“${search}” কেউ চায়নি এখনো` : narrowed ? "এমন পোস্ট এখন নেই" : "এখনো কেউ বই চায়নি"}</p>
              <p className="mt-1 text-lg text-stone-600">{search || !narrowed ? "তোমার লাগলে তুমিই পোস্ট দাও।" : "অন্য ধরন বা অন্য জেলা দেখো।"}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link to={askLink} className={primary}>বই চেয়ে পোস্ট দাও</Link>
                {narrowed && <button type="button" onClick={() => setParams({}, { replace: true })} className={secondary}>সব পোস্ট দেখো</button>}
              </div>
            </div>
          ) : (
            <ul>
              {requests.map((r) => (
                <li key={r._id} className="gap-x-8 border-t border-stone-200 py-5 md:flex md:items-center md:justify-between">
                  <div className="min-w-0">
                    <h2 className="break-words text-xl font-bold leading-snug text-stone-900">
                      <Link to={`/book-requests/${r._id}`} className="hover:underline">{r.title}</Link>
                    </h2>
                    {r.author && <p className="break-words text-base text-stone-600">{r.author}</p>}
                    <p className="mt-1 text-base text-stone-700">
                      <strong className="font-semibold text-stone-900">{priceText(r)}</strong>, {peopleText(r.people)}
                    </p>
                    <p className="text-base text-stone-600">
                      {home?.district === r.area.district && <span className="font-semibold text-emerald-700">তোমার জেলায়: </span>}
                      {areaName(r.area)}
                    </p>
                  </div>
                  <div className="mt-3 flex-shrink-0 md:mt-0"><RequestActions request={r} mine={mine} /></div>
                </li>
              ))}
            </ul>
          )}
          {meta && meta.totalPages > 1 && (
            <nav aria-label="পাতা" className="mt-8 flex items-center justify-between gap-3">
              <button type="button" disabled={page <= 1} onClick={() => go({ page: String(page - 1) })} className={secondary}>আগের পাতা</button>
              <span className="text-stone-600">{bnNumber(page)} / {bnNumber(meta.totalPages)}</span>
              <button type="button" disabled={page >= meta.totalPages} onClick={() => go({ page: String(page + 1) })} className={secondary}>পরের পাতা</button>
            </nav>
          )}
        </div>

        <section className="mt-14 border-t border-stone-200 pt-8">
          <h2 className={sectionTitle}>যেভাবে বই পাবে</h2>
          <ol className="mt-3 max-w-3xl list-decimal space-y-1.5 pl-6 text-lg leading-relaxed text-stone-700">
            {HOW.map((s) => <li key={s}>{s}</li>)}
          </ol>
          <p className="mt-3 max-w-3xl text-lg leading-relaxed text-stone-700">তোমার নাম বা ফোন নম্বর এখানে কেউ দেখবে না। পোস্ট ৪৫ দিন পর নিজে থেকে বন্ধ হয়ে যায়।</p>
        </section>
      </div>
    </div>
  );
};

export default RequestList;
