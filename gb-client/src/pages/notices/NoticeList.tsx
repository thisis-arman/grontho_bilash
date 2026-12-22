import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import {
  Notice,
  NOTICE_AUDIENCES,
  NOTICE_TYPES,
  NoticeAudience,
  noticeTypeLabel,
  useGetNoticesQuery,
} from "../../redux/features/notice/noticeApi";
import { bnNumber } from "../../i18n/labels";
import { usePageMeta } from "../../utils/usePageMeta";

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

const chip = (active: boolean) =>
  `min-h-11 whitespace-nowrap rounded-xl border px-4 text-base font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 ${
    active ? "border-stone-900 bg-stone-900 text-white" : "border-stone-200 bg-white text-stone-700 hover:border-stone-400"
  }`;

const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(d);

const dayLabel = (iso: string) => {
  const now = new Date();
  if (iso === dayKey(now)) return "আজ";
  if (iso === dayKey(new Date(now.getTime() - 86_400_000))) return "গতকাল";
  return longDate(iso);
};
const longDate = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const deadlineText = (iso: string) => {
  const today = Date.parse(dayKey(new Date()));
  const left = Math.round((Date.parse(iso.slice(0, 10)) - today) / 86_400_000);
  if (left < 0) return "সময় শেষ";
  return `শেষ তারিখ ${longDate(iso)}${left === 0 ? ", আজই" : `, আর ${bnNumber(left)} দিন`}`;
};

const NoticeRow = ({ notice }: { notice: Notice }) => (
  <li>
    <a
      href={notice.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-start gap-4 py-4 focus-visible:rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
    >
      <span className="min-w-0 flex-1">
        <span className="block break-words text-base font-semibold sm:text-lg leading-snug text-stone-900 group-hover:underline">{notice.title}</span>
        <span className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-stone-600">
          <span>{notice.sourceName}</span>
          <span className="font-semibold text-stone-900">{noticeTypeLabel(notice.type)}</span>
        </span>
        {notice.deadline && (
          <span className="mt-2 inline-block rounded-lg bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900">{deadlineText(notice.deadline)}</span>
        )}
      </span>
      <ExternalLink size={18} aria-hidden="true" className="mt-1 flex-shrink-0 text-stone-400 group-hover:text-stone-900" />
      <span className="sr-only">(অফিসিয়াল সাইটে খুলবে)</span>
    </a>
  </li>
);

const NoticeList = () => {
  const [params, setParams] = useSearchParams();
  const [saved, setSaved] = useState(readSaved);
  const wanted = params.get("for") ?? saved;
  const audience = NOTICE_AUDIENCES.find((a) => a.value === wanted)?.value ?? "";
  const type = NOTICE_TYPES.find((t) => t.value === params.get("type"))?.value ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);

  usePageMeta(
    "শিক্ষা নোটিশ: রুটিন, ফলাফল, ফরম পূরণ ও ভর্তি",
    "জাতীয় বিশ্ববিদ্যালয়, শিক্ষা বোর্ড, কারিগরি ও মাদ্রাসা বোর্ড এবং BPSC-র নতুন নোটিশ এক জায়গায়, তারিখ আর অফিসিয়াল লিংকসহ।"
  );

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

  const days = new Map<string, Notice[]>();
  for (const n of notices) {
    const key = n.noticeDate.slice(0, 10);
    days.set(key, [...(days.get(key) ?? []), n]);
  }

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-3xl px-4 pb-20 pt-10 sm:px-6 sm:pt-14">
        <h1 className="font-display text-4xl font-bold text-stone-900 sm:text-5xl">নোটিশ</h1>
        <p className="mt-3 text-lg leading-relaxed text-stone-600">
          রুটিন, ফলাফল, ফরম পূরণ, ভর্তি। অফিসিয়াল সাইট থেকে আনা, প্রতিটায় মূল লিংক আছে।
        </p>

        <h2 className="mt-8 text-base font-semibold text-stone-900">তুমি কী পড়ছ?</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" aria-pressed={!audience} onClick={() => choose("")} className={chip(!audience)}>
            সব
          </button>
          {NOTICE_AUDIENCES.map((a) => (
            <button key={a.value} type="button" aria-pressed={audience === a.value} onClick={() => choose(a.value)} className={chip(audience === a.value)}>
              {a.bn}
            </button>
          ))}
        </div>

        {types.length > 1 && (
          <label className="mt-4 flex items-center gap-3 text-base text-stone-700">
            <span className="flex-shrink-0">কী ধরনের</span>
            <select
              value={type}
              onChange={(e) => go({ type: e.target.value })}
              className="h-11 min-w-0 flex-1 rounded-xl border border-stone-200 bg-white px-3 text-base text-stone-900 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-200 sm:max-w-xs"
            >
              <option value="">সব নোটিশ</option>
              {types.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.bn}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className={`mt-10 transition-opacity ${isFetching && !isLoading ? "opacity-50" : ""}`} aria-live="polite" aria-busy={isFetching}>
          {isLoading ? (
            <div className="space-y-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-lg bg-stone-100 motion-reduce:animate-none" />
              ))}
            </div>
          ) : isError ? (
            <div>
              <p className="text-lg text-stone-700">নোটিশগুলো লোড করা গেল না।</p>
              <button type="button" onClick={refetch} className={`${chip(true)} mt-4`}>
                আবার চেষ্টা করো
              </button>
            </div>
          ) : notices.length === 0 ? (
            <div>
              <p className="text-lg text-stone-700">এখানে এখন কোনো নোটিশ নেই।</p>
              {(audience || type) && (
                <button type="button" onClick={() => choose("")} className={`${chip(true)} mt-4`}>
                  সব নোটিশ দেখো
                </button>
              )}
            </div>
          ) : (
            [...days].map(([day, items]) => (
              <section key={day} className="mb-10">
                <h2 className="border-b-2 border-stone-900 pb-2 font-display text-xl font-bold text-stone-900">{dayLabel(day)}</h2>
                <ul className="divide-y divide-stone-200">
                  {items.map((n) => (
                    <NoticeRow key={n._id} notice={n} />
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>

        {totalPages > 1 && (
          <nav aria-label="পাতা" className="flex items-center justify-between gap-3">
            <button type="button" disabled={page <= 1} onClick={() => go({ page: page - 1 })} className={`${chip(false)} disabled:opacity-40`}>
              নতুন নোটিশ
            </button>
            <span className="text-stone-600">
              {bnNumber(page)} / {bnNumber(totalPages)}
            </span>
            <button type="button" disabled={page >= totalPages} onClick={() => go({ page: page + 1 })} className={`${chip(false)} disabled:opacity-40`}>
              আগের নোটিশ
            </button>
          </nav>
        )}

        <p className="mt-12 text-sm leading-relaxed text-stone-600">
          গ্রন্থবিলাস কোনো সরকারি সাইট নয়। ফি দেওয়া বা ফরম জমার আগে মূল নোটিশটা পড়ে নিও।
        </p>
      </div>
    </div>
  );
};

export default NoticeList;
