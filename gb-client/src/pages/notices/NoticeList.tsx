import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { ChevronDown, ExternalLink } from "lucide-react";
import {
  Notice,
  NOTICE_AUDIENCES,
  NOTICE_TYPES,
  NoticeAudience,
  noticeTypeLabel,
  useGetNoticesQuery,
} from "../../redux/features/notice/noticeApi";
import { bnNumber } from "../../i18n/labels";
import { chip, chipRow, container, focus, pageTitle, textLink } from "../../components/ui/page";
import { primary, secondary } from "../jobs/JobCard";
import { staticMeta, usePageMeta } from "../../utils/usePageMeta";
import { dayLabel, deadlineText } from "./noticeDates";

// Official notices, newest first, grouped by day. The student picks what
// they study once; it is remembered on this device.

const STORE_KEY = "gb-notice-for";
const readSaved = () => {
  try {
    return localStorage.getItem(STORE_KEY) ?? "";
  } catch {
    return "";
  }
};

const NoticeRow = ({ notice }: { notice: Notice }) => (
  <li className="border-t border-stone-200 first:border-t-0">
    <a href={notice.url} target="_blank" rel="noopener noreferrer" className={`group flex items-start gap-4 rounded py-4 ${focus}`}>
      <span className="min-w-0 flex-1">
        <span className="block break-words text-lg font-semibold leading-snug text-stone-900 group-hover:underline">{notice.title}</span>
        <span className="mt-1 flex flex-wrap gap-x-3 text-base text-stone-600">
          {notice.type !== "other" && <span className="font-semibold text-stone-900">{noticeTypeLabel(notice.type)}</span>}
          <span>{notice.sourceName}</span>
        </span>
        {notice.deadline && <span className="mt-1 block text-base font-semibold text-red-700">{deadlineText(notice.deadline)}</span>}
      </span>
      <ExternalLink size={18} aria-hidden="true" className="mt-1.5 flex-shrink-0 text-stone-500 group-hover:text-stone-900" />
      <span className="sr-only">(অফিসিয়াল সাইটে খুলবে)</span>
    </a>
  </li>
);

// One day. Office letters matter to few students, so they wait behind one
// tap unless the student asked for that kind.
const Day = ({ day, items, showAll }: { day: string; items: Notice[]; showAll: boolean }) => {
  const main = showAll ? items : items.filter((n) => n.type !== "other");
  const rest = showAll ? [] : items.filter((n) => n.type === "other");
  return (
    <section className="mb-9">
      <h2 className="font-display text-2xl font-bold text-stone-900">{dayLabel(day)}</h2>
      {main.length > 0 && (
        <ul className="mt-1">
          {main.map((n) => (
            <NoticeRow key={n._id} notice={n} />
          ))}
        </ul>
      )}
      {rest.length > 0 && (
        <details className="group/rest border-t border-stone-200">
          <summary className={`flex min-h-12 cursor-pointer list-none items-center gap-2 rounded text-base font-semibold text-stone-700 hover:text-stone-900 [&::-webkit-details-marker]:hidden ${focus}`}>
            <ChevronDown size={18} aria-hidden="true" className="transition-transform group-open/rest:rotate-180 motion-reduce:transition-none" />
            অফিসের চিঠি আর অন্যান্য ({bnNumber(rest.length)}টা)
          </summary>
          <ul>
            {rest.map((n) => (
              <NoticeRow key={n._id} notice={n} />
            ))}
          </ul>
        </details>
      )}
    </section>
  );
};

const NoticeList = () => {
  const [params, setParams] = useSearchParams();
  const [saved, setSaved] = useState(readSaved);
  const wanted = params.get("for") ?? (saved === "job" ? "" : saved);
  const audience = NOTICE_AUDIENCES.find((a) => a.value === wanted)?.value ?? "";
  const type = NOTICE_TYPES.find((t) => t.value === params.get("type"))?.value ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);

  usePageMeta(...staticMeta("/notices"));

  const { data, isLoading, isFetching, isError, refetch } = useGetNoticesQuery({ audience, type, page });
  const notices = data?.data.data ?? [];
  const totalPages = data?.data.meta.totalPages ?? 0;
  const types = NOTICE_TYPES.filter((t) => data?.data.types.includes(t.value) || t.value === type);

  const go = (next: { for?: string; type?: string; page?: number }) => {
    const p = new URLSearchParams();
    const values = { for: audience, type, page: 1, ...next };
    if (values.for) p.set("for", values.for);
    if (values.type) p.set("type", values.type);
    if (values.page > 1) p.set("page", String(values.page));
    setParams(p, { replace: !next.page });
    if (next.page) window.scrollTo({ top: 0 });
  };
  const choose = (value: NoticeAudience | "") => {
    try {
      localStorage.setItem(STORE_KEY, value);
    } catch {
      // Private browsing: the choice just isn't remembered.
    }
    setSaved(value);
    go({ for: value, type: "" });
  };

  if (params.get("for") === "job") return <Navigate to="/jobs" replace />;

  const days = new Map<string, Notice[]>();
  for (const n of notices) {
    const key = n.noticeDate.slice(0, 10);
    days.set(key, [...(days.get(key) ?? []), n]);
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <div className={`${container} pb-20 pt-8 sm:pt-12`}>
        <h1 className={pageTitle}>নোটিশ</h1>
        <p className="mt-2 max-w-2xl text-lg leading-relaxed text-stone-600">রুটিন, রেজাল্ট, ফরম ফিলাপ, ভর্তি। চাপ দিলে অফিসিয়াল নোটিশটাই খুলবে।</p>

        <div className="mt-6 gap-x-12 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
          <div className="lg:sticky lg:top-24">
            <h2 className="text-lg font-bold text-stone-900">তুমি কিসে পড়ো?</h2>
            <div role="group" aria-label="তুমি কিসে পড়ো?" className="mt-2 flex flex-wrap gap-2">
              <button type="button" aria-pressed={!audience} onClick={() => choose("")} className={chip(!audience)}>
                সব
              </button>
              {NOTICE_AUDIENCES.filter((a) => a.value !== "job").map((a) => (
                <button key={a.value} type="button" aria-pressed={audience === a.value} onClick={() => choose(a.value)} className={chip(audience === a.value)}>
                  {a.bn}
                </button>
              ))}
            </div>

            {types.length > 1 && (
              <>
                <h2 className="mt-5 text-lg font-bold text-stone-900">কিসের নোটিশ?</h2>
                <div role="group" aria-label="কিসের নোটিশ?" className={`${chipRow} mt-1`}>
                  <button type="button" aria-pressed={!type} onClick={() => go({ type: "" })} className={chip(!type)}>
                    সব
                  </button>
                  {types.map((t) => (
                    <button key={t.value} type="button" aria-pressed={type === t.value} onClick={() => go({ type: t.value })} className={chip(type === t.value)}>
                      {t.bn}
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Jobs have their own page, with filters by employer. */}
            <Link to="/jobs" className={`${textLink} mt-3`}>
              চাকরির সার্কুলার আলাদা পেজে
            </Link>
          </div>

          <div className={`mt-6 min-w-0 transition-opacity lg:mt-0 ${isFetching && !isLoading ? "opacity-50" : ""}`} aria-live="polite" aria-busy={isFetching}>
            {isLoading ? (
              <div className="space-y-4">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-16 rounded-lg bg-stone-200" />
                ))}
              </div>
            ) : isError ? (
              <div>
                <p className="text-lg text-stone-700">নোটিশগুলো লোড হলো না। নেট ঠিক আছে তো?</p>
                <button type="button" onClick={refetch} className={`${primary} mt-4 px-5`}>
                  আবার চেষ্টা করো
                </button>
              </div>
            ) : notices.length === 0 ? (
              <div>
                <p className="text-lg text-stone-700">আপাতত এমন কোনো নোটিশ নেই।</p>
                {(audience || type) && (
                  <button type="button" onClick={() => choose("")} className={`${primary} mt-4 px-5`}>
                    সব নোটিশ দেখো
                  </button>
                )}
              </div>
            ) : (
              [...days].map(([day, items]) => (
                <Day key={day} day={day} items={items} showAll={type === "other"} />
              ))
            )}

            {!isLoading && !isError && totalPages > 1 && (
              <nav aria-label="পাতা" className="flex items-center justify-between gap-3">
                <button type="button" disabled={page <= 1} onClick={() => go({ page: page - 1 })} className={`${secondary} px-4 disabled:opacity-40`}>
                  নতুন নোটিশ
                </button>
                <span className="text-stone-600">
                  {bnNumber(page)} / {bnNumber(totalPages)}
                </span>
                <button type="button" disabled={page >= totalPages} onClick={() => go({ page: page + 1 })} className={`${secondary} px-4 disabled:opacity-40`}>
                  আগের নোটিশ
                </button>
              </nav>
            )}

            <p className="mt-10 text-base leading-relaxed text-stone-600">আমরা সরকারি সাইট না। টাকা বা ফরম জমা দেওয়ার আগে অফিসিয়াল নোটিশটা একবার পড়ে নিও।</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NoticeList;
