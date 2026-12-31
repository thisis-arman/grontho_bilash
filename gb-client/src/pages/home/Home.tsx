import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useGetProductsQuery } from "../../redux/features/book/bookApi";
import { useGetAdmissionUnitsQuery, type HscGroup } from "../../redux/features/admission/admissionApi";
import { useGetJobsQuery, useGetNoticesQuery, noticeTypeLabel, type Notice } from "../../redux/features/notice/noticeApi";
import { IProduct } from "../../types/interface";
import { bnNumber, taka } from "../../i18n/labels";
import BookCover from "../books/BookCover";
import SearchBox from "../../components/search/SearchBox";
import { countIn, HSC_ICT, levelOf } from "../chapters/heat";
import { TOOLS } from "../tools/toolsList";
import { checkUnit, GROUPS as HSC_GROUPS } from "../tools/admission/eligibility";
import { educationText, employerOf, jobHeadline } from "../jobs/jobFacts";
import { daysLeft, shortDate } from "../notices/noticeDates";
import { GROUPS, readGroup, saveGroup, type Group } from "./groups";

const container = "mx-auto w-full max-w-6xl px-4 sm:px-6";
const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2";
const sectionTitle = "min-w-0 break-words font-display text-[2rem] font-bold leading-tight text-stone-900 sm:text-[2.75rem]";
const lead = "mt-3 max-w-lg text-lg leading-relaxed text-stone-600";
const textLink = `inline-flex min-h-11 flex-shrink-0 items-center rounded text-base font-semibold text-stone-900 underline decoration-amber-500 decoration-2 underline-offset-[6px] hover:decoration-stone-900 ${focus}`;
const button = `inline-flex min-h-[3.25rem] items-center justify-center rounded-full bg-amber-400 px-7 text-lg font-semibold text-stone-900 transition-colors hover:bg-amber-300 ${focus}`;
const section = "border-t border-stone-200 py-16 sm:py-24";

// basePrice is what the buyer pays. discountPrice holds the earlier, higher
// price and is only worth showing (crossed out) when it really is higher.
const getOriginalPrice = (product: IProduct) => {
  const { basePrice, discountPrice } = product.price;
  return discountPrice > basePrice ? discountPrice : null;
};

const isOutOfStock = (product: IProduct) => {
  if (product.stockStatus === "Out of Stock") return true;
  if (product.productType === "Digital") return false;
  return (product.inventory?.quantity ?? 0) <= 0;
};

// Defers a section's request until it is close to the viewport, so it does
// not compete with the top of the page on first load.
const useNearViewport = <T extends HTMLElement>(rootMargin = "700px") => {
  const ref = useRef<T | null>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    if (near) return;
    const element = ref.current;
    if (!element) return;
    if (!("IntersectionObserver" in window)) {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => entries[0]?.isIntersecting && setNear(true), { rootMargin });
    observer.observe(element);
    return () => observer.disconnect();
  }, [rootMargin, near]);

  return { ref, near };
};

const Head = ({ title, text, link }: { title: string; text?: string; link?: ReactNode }) => (
  <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
    <div className="min-w-0">
      <h2 className={sectionTitle}>{title}</h2>
      {text && <p className={lead}>{text}</p>}
    </div>
    {link}
  </div>
);

const Failed = ({ children, onRetry }: { children: ReactNode; onRetry: () => void }) => (
  <p className="py-4 text-base text-stone-600">
    {children}{" "}
    <button type="button" onClick={onRetry} className={textLink}>
      আবার চেষ্টা করো
    </button>
  </p>
);

/* ── What you study, and what is new for you ─────────────────────────── */

const LINES = 4;
// Office letters matter to few students, so they only fill what is left.
const usefulFirst = (list: Notice[]) => [...list.filter((n) => n.type !== "other"), ...list.filter((n) => n.type === "other")].slice(0, LINES);

const lineTitle = "line-clamp-2 break-words text-[1.0625rem] font-semibold leading-snug text-stone-900 group-hover:underline";
const lineFacts = "mt-1 flex flex-wrap gap-x-3 text-[0.9375rem] text-stone-600";

const NoticeLine = ({ notice }: { notice: Notice }) => (
  <a href={notice.url} target="_blank" rel="noopener noreferrer" className={`group block rounded py-3.5 ${focus}`}>
    <span className={lineTitle}>{notice.title}</span>
    <span className={lineFacts}>
      <span>{shortDate(notice.noticeDate)}</span>
      {notice.type !== "other" && <span className="text-stone-900">{noticeTypeLabel(notice.type)}</span>}
      <span>{notice.sourceName}</span>
    </span>
  </a>
);

const timeLeft = (deadline: string) => (daysLeft(deadline) > 0 ? `${bnNumber(daysLeft(deadline))} দিন বাকি` : "আজ শেষ দিন");

const JobLine = ({ job }: { job: Notice }) => (
  <Link to={`/jobs/${job._id}`} className={`group block rounded py-3.5 ${focus}`}>
    <span className={lineTitle}>{jobHeadline(job)}</span>
    <span className={lineFacts}>
      <span>{employerOf(job)}</span>
      {!!job.posts && <span className="text-stone-900">{bnNumber(job.posts)}টি পদ</span>}
      {job.deadline && <span>{timeLeft(job.deadline)}</span>}
    </span>
  </Link>
);

const Fresh = ({ group }: { group: Group }) => {
  const forJobs = group.value === "job";
  const notices = useGetNoticesQuery(group.notices, { skip: forJobs });
  const jobs = useGetJobsQuery({ education: "hsc" }, { skip: !forJobs });
  const { isFetching, isError, refetch } = forJobs ? jobs : notices;
  // currentData, not data: never show one group's notices under another's name.
  const lines = forJobs ? (jobs.currentData?.data.data ?? []).slice(0, LINES) : usefulFirst(notices.currentData?.data.data ?? []);
  const all = forJobs ? "/jobs" : `/notices?${new URLSearchParams({ ...(group.notices.audience && { for: group.notices.audience }), ...(group.notices.type && { type: group.notices.type }) })}`;

  return (
    <div className="min-w-0">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <h2 className="font-display text-2xl font-bold text-stone-900">{forJobs ? "এখন আবেদন চলছে" : "নতুন নোটিশ"}</h2>
        <Link to={all} className={textLink}>
          সব দেখো
        </Link>
      </div>
      {/* The height is held, so changing the group doesn't make the page jump. */}
      <div className="mt-2 min-h-[23.5rem]" aria-busy={isFetching}>
        {lines.length > 0 ? (
          <ul className="divide-y divide-stone-200 border-t border-stone-200">
            {lines.map((n) => (
              <li key={n._id}>{forJobs ? <JobLine job={n} /> : <NoticeLine notice={n} />}</li>
            ))}
          </ul>
        ) : isError ? (
          <Failed onRetry={refetch}>লোড হলো না।</Failed>
        ) : isFetching ? (
          <ul aria-label="লোড হচ্ছে" className="divide-y divide-stone-200 border-t border-stone-200">
            {Array.from({ length: LINES }, (_, i) => (
              <li key={i} className="py-5">
                <span className="block h-4 w-5/6 rounded bg-stone-100" />
                <span className="mt-3 block h-3 w-2/5 rounded bg-stone-100" />
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-4 text-base text-stone-600">আপাতত নতুন কিছু নেই।</p>
        )}
      </div>
    </div>
  );
};

const Start = ({ group, onChoose }: { group: Group; onChoose: (g: Group) => void }) => (
  <section className={`${container} pb-14 pt-12 sm:pb-20 sm:pt-24`}>
    <h1 className="font-display text-[3.25rem] font-bold leading-[1.1] text-stone-900 sm:text-[5.5rem]">তুমি কিসে পড়ো?</h1>
    <p className="mt-4 max-w-xl text-lg leading-relaxed text-stone-600 sm:text-xl sm:leading-relaxed">সিলেক্ট করো, তোমার যা যা লাগবে দেখিয়ে দিচ্ছি।</p>

    <div
      role="group"
      aria-label="তুমি কিসে পড়ো?"
      className="-mx-4 mt-8 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:mt-10 sm:flex-wrap sm:px-0"
    >
      {GROUPS.map((g) => (
        <button
          key={g.value}
          type="button"
          aria-pressed={g.value === group.value}
          onClick={() => onChoose(g)}
          className={`min-h-12 flex-shrink-0 whitespace-nowrap rounded-full border px-5 text-[1.0625rem] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-500 ${
            g.value === group.value ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 bg-white text-stone-800 hover:border-stone-900"
          }`}
        >
          {g.name}
        </button>
      ))}
    </div>

    <div className="mt-12 grid gap-x-16 gap-y-12 sm:mt-16 lg:grid-cols-2">
      <div className="min-w-0">
        <h2 className="flex min-h-11 items-center font-display text-2xl font-bold text-stone-900">{group.title}</h2>
        <ul className="mt-2 divide-y divide-stone-200 border-t border-stone-200">
          {group.links.map((l) => (
            <li key={l.to}>
              <Link to={l.to} className={`group flex min-h-[5rem] items-center gap-4 rounded py-3 ${focus}`}>
                <l.icon size={24} strokeWidth={1.75} aria-hidden="true" className="flex-shrink-0 text-stone-700" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[1.0625rem] font-semibold leading-snug text-stone-900 group-hover:underline">{l.name}</span>
                  <span className="mt-0.5 block text-[0.9375rem] leading-snug text-stone-600">{l.text}</span>
                </span>
                <ChevronRight size={20} aria-hidden="true" className="flex-shrink-0 text-stone-400" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <Fresh group={group} />
    </div>
  </section>
);

/* ── Which universities a GPA is enough for ──────────────────────────── */

const field = "mt-1.5 block h-[3.25rem] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-lg text-stone-900 focus:border-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-900";
const validGpa = (text: string) => text.trim() !== "" && Number(text) >= 1 && Number(text) <= 5;
// The years most of this season's applicants passed in. The full tool asks.
const YEARS = { sscYear: 2024, hscYear: 2026 };

const Eligibility = () => {
  const { ref, near } = useNearViewport<HTMLElement>();
  const { data, isError, refetch } = useGetAdmissionUnitsQuery(undefined, { skip: !near });
  const [stream, setStream] = useState<HscGroup>("science");
  const [ssc, setSsc] = useState("4.50");
  const [hsc, setHsc] = useState("4.25");
  const valid = validGpa(ssc) && validGpa(hsc);

  const rows = useMemo(() => {
    if (!data || !valid) return [];
    const student = { group: stream, ssc: Number(ssc), hsc: Number(hsc), ...YEARS, grades: {} };
    const count = new Map<string, number>();
    for (const unit of data.data) {
      const ok = checkUnit(unit, student).status !== "no";
      count.set(unit.university, (count.get(unit.university) ?? 0) + (ok ? 1 : 0));
    }
    return [...count];
  }, [data, valid, stream, ssc, hsc]);

  return (
    <section ref={ref} className={section}>
      <div className={`${container} grid gap-x-16 gap-y-10 lg:grid-cols-2`}>
        <div className="min-w-0">
          <h2 className={sectionTitle}>তোমার GPA দিয়ে কোথায় আবেদন করতে পারবে?</h2>
          <p className={lead}>রেজাল্ট বসাও, কোন ভার্সিটিতে কয়টা ইউনিটে GPA মেলে সাথে সাথে দেখাবে।</p>
          <Link to="/tools/admission-eligibility" className={`${button} mt-8`}>
            ইউনিট ধরে দেখো
          </Link>
        </div>

        <div className="min-w-0">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <label className="col-span-2 text-base text-stone-600 sm:col-span-1">
              বিভাগ
              <select value={stream} onChange={(e) => setStream(e.target.value as HscGroup)} className={field}>
                {HSC_GROUPS.map((g) => (
                  <option key={g.value} value={g.value}>{g.label}</option>
                ))}
              </select>
            </label>
            <label className="text-base text-stone-600">
              SSC GPA
              <input inputMode="decimal" value={ssc} onChange={(e) => setSsc(e.target.value)} aria-invalid={!validGpa(ssc)} className={field} />
            </label>
            <label className="text-base text-stone-600">
              HSC GPA
              <input inputMode="decimal" value={hsc} onChange={(e) => setHsc(e.target.value)} aria-invalid={!validGpa(hsc)} className={field} />
            </label>
          </div>
          <div className="mt-6 min-h-[19rem]" aria-live="polite">
            {isError ? (
              <Failed onRetry={refetch}>ভার্সিটির শর্তগুলো লোড হলো না।</Failed>
            ) : !valid ? (
              <p className="py-4 text-base text-stone-600">GPA ১ থেকে ৫-এর মধ্যে দাও, যেমন 4.50</p>
            ) : (
              <>
                <ul className="divide-y divide-stone-200 border-y border-stone-200">
                  {rows.map(([name, n]) => (
                    <li key={name} className="flex min-h-[3.25rem] items-center justify-between gap-4 py-2 text-[1.0625rem]">
                      <span className="min-w-0 break-words text-stone-900">{name}</span>
                      <span className={`flex-shrink-0 ${n ? "font-semibold text-emerald-700" : "text-stone-500"}`}>{n ? `${bnNumber(n)}টি ইউনিট` : "মেলেনি"}</span>
                    </li>
                  ))}
                </ul>
                {rows.length > 0 && <p className="mt-3 text-[0.9375rem] leading-relaxed text-stone-600">২০২৪-এ SSC আর ২০২৬-এ HSC ধরে হিসাব। কিছু ইউনিটে আলাদা সাবজেক্টের গ্রেডও লাগে।</p>}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

/* ── Which ICT chapter first ─────────────────────────────────────────── */

// Chapters with enough board papers to say something, most asked first.
const ICT_BARS = HSC_ICT.chapters
  .filter((c) => levelOf(HSC_ICT, c) !== "few")
  .map((c) => ({ name: c.name, n: HSC_ICT.cq.reduce((sum, p) => sum + countIn(p, c.no), 0) }))
  .sort((a, b) => b.n - a.n);

const Ict = () => (
  <section className={section}>
    <div className={`${container} grid gap-x-16 gap-y-10 lg:grid-cols-2`}>
      <div className="min-w-0">
        <h2 className={sectionTitle}>HSC ICT-র কোন চ্যাপ্টার আগে পড়বে?</h2>
        <p className={lead}>{bnNumber(HSC_ICT.cq.length)}টি বোর্ড প্রশ্ন মিলিয়ে দেখেছি, কোন চ্যাপ্টার থেকে কয়টা সৃজনশীল এসেছে।</p>
        <Link to="/chapters/hsc-ict" className={`${textLink} mt-5`}>
          পুরো হিসাব দেখো
        </Link>
      </div>
      <ul className="min-w-0 space-y-5">
        {ICT_BARS.map((c, i) => (
          <li key={c.name}>
            <span className="flex items-baseline justify-between gap-4 text-[1.0625rem] text-stone-900">
              <span className="min-w-0">{c.name}</span>
              <span className="flex-shrink-0 font-semibold">{bnNumber(c.n)}টি</span>
            </span>
            <span aria-hidden="true" className="mt-2 block h-2.5 rounded-r bg-stone-100">
              <span className={`block h-full rounded-r ${i < 3 ? "bg-amber-400" : "bg-stone-300"}`} style={{ width: `${(c.n / ICT_BARS[0].n) * 100}%` }} />
            </span>
          </li>
        ))}
        <li className="text-[0.9375rem] text-stone-600">ডেটাবেজ চ্যাপ্টার সব বছরের সিলেবাসে ছিল না, তাই এখানে নেই।</li>
      </ul>
    </div>
  </section>
);

/* ── Books ───────────────────────────────────────────────────────────── */

const Book = memo(({ product }: { product: IProduct }) => {
  const original = getOriginalPrice(product);
  return (
    <li className="min-w-0">
      <Link to={`/products/${product.slug}`} className={`group block rounded-xl ${focus}`}>
        <BookCover image={product.images?.[0]} title={product.title} sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 180px" />
        <span className="mt-3 line-clamp-2 break-words text-base leading-snug text-stone-900 group-hover:underline">{product.title}</span>
        <span className="mt-1 flex items-baseline gap-2 font-display text-xl font-bold text-stone-900">
          {taka(product.price.basePrice)}
          {original !== null && <s className="text-sm font-normal text-stone-600">{taka(original)}</s>}
        </span>
        {isOutOfStock(product) && <span className="text-sm text-stone-600">স্টক শেষ</span>}
      </Link>
    </li>
  );
});
Book.displayName = "Book";

const booksGrid = "mt-10 grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-6";

const Books = () => {
  const { ref, near } = useNearViewport<HTMLElement>();
  const { data, isLoading, isError, refetch } = useGetProductsQuery({ limit: 6, sortBy: "createdAt", sortOrder: "desc" }, { skip: !near });
  const books: IProduct[] = data?.data?.data ?? [];

  return (
    <section ref={ref} className={section}>
      <div className={container}>
        <Head
          title="কম দামে বই কিনো"
          text="পুরনো বই, নতুন বই, নোট। নিজের জেলারটা আগে দেখো।"
          link={
            <Link to="/books" className={textLink}>
              সব বই দেখো
            </Link>
          }
        />
        <div className="mt-8 max-w-2xl">
          <SearchBox id="home-search" placeholder="কোন বই খুঁজছ?" />
        </div>
        {isError ? (
          <Failed onRetry={refetch}>বইগুলো লোড হলো না।</Failed>
        ) : !near || isLoading ? (
          <ul aria-label="বই লোড হচ্ছে" className={booksGrid}>
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i}>
                <span className="block aspect-[3/4] rounded-xl bg-stone-100" />
                <span className="mt-3 block h-4 w-4/5 rounded bg-stone-100" />
                <span className="mt-3 block h-4 w-1/3 rounded bg-stone-100" />
              </li>
            ))}
          </ul>
        ) : books.length ? (
          <ul className={booksGrid}>
            {books.map((b) => (
              <Book key={b._id} product={b} />
            ))}
          </ul>
        ) : (
          <p className="mt-6 text-base text-stone-600">এখনো কোনো বই নেই। প্রথম বইটা তুমিই দাও!</p>
        )}

        <div className="mt-14 flex flex-col items-start gap-6 rounded-3xl bg-amber-100 p-7 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <h3 className="font-display text-[1.75rem] font-bold leading-tight text-stone-900 sm:text-4xl">পুরনো বই পড়ে আছে? বেচে দাও!</h3>
            <p className="mt-2 text-lg leading-relaxed text-stone-700">ছবি আর দাম দিয়ে পোস্ট করো। কোনো টাকা লাগে না।</p>
          </div>
          <Link to="/user/add-product" className={`inline-flex min-h-[3.25rem] flex-shrink-0 items-center rounded-full bg-stone-900 px-7 text-lg font-semibold text-white transition-colors hover:bg-stone-700 ${focus}`}>
            বই পোস্ট করো
          </Link>
        </div>
      </div>
    </section>
  );
};

/* ── Jobs ────────────────────────────────────────────────────────────── */

const JOBS_LINK = "/jobs?sector=govt&education=hsc";

const Jobs = () => {
  const { ref, near } = useNearViewport<HTMLElement>();
  const { data, isError } = useGetJobsQuery({ sector: "govt", education: "hsc" }, { skip: !near });
  const jobs = (data?.data.data ?? []).slice(0, 4);
  // Nothing open, or the list didn't load: the menu still links to jobs.
  if (isError || (data && !jobs.length)) return null;

  return (
    <section ref={ref} className={section}>
      <div className={container}>
        <Head
          title="HSC পাসেই সরকারি চাকরি"
          text="যেগুলোতে এখন আবেদন চলছে।"
          link={
            <Link to={JOBS_LINK} className={textLink}>
              সব সার্কুলার দেখো
            </Link>
          }
        />
        <ul className="mt-10 min-h-[20rem] divide-y divide-stone-200 border-y border-stone-200" aria-busy={!data}>
          {jobs.map((j) => (
            <li key={j._id}>
              <Link to={`/jobs/${j._id}`} className={`group grid gap-x-8 gap-y-1 rounded py-5 sm:grid-cols-[minmax(0,1fr)_7rem_8rem] sm:items-center ${focus}`}>
                <span className="min-w-0">
                  <span className="block break-words text-lg font-semibold leading-snug text-stone-900 group-hover:underline">{jobHeadline(j)}</span>
                  <span className="mt-0.5 block text-base text-stone-600">{[employerOf(j), educationText(j)].filter(Boolean).join(", ")}</span>
                </span>
                <span className="text-base text-stone-900">{j.posts ? `${bnNumber(j.posts)}টি পদ` : ""}</span>
                <span className="text-base font-semibold text-stone-900 sm:text-right">{j.deadline ? timeLeft(j.deadline) : ""}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

/* ── Tools, tuition and the bookshelf ────────────────────────────────── */

const More = () => (
  <section className={section}>
    <div className={`${container} grid gap-x-16 gap-y-14 lg:grid-cols-2`}>
      <div className="min-w-0">
        <h2 className={sectionTitle}>দরকারি টুলস</h2>
        <ul className="mt-6 divide-y divide-stone-200 border-y border-stone-200">
          {TOOLS.filter((t) => t.path !== "/tools/admission-eligibility").map((t) => (
            <li key={t.path}>
              <Link to={t.path} className={`group flex min-h-[3.75rem] items-center gap-4 rounded py-2 ${focus}`}>
                <t.icon size={22} strokeWidth={1.75} aria-hidden="true" className="flex-shrink-0 text-stone-700" />
                <span className="min-w-0 flex-1 text-[1.0625rem] text-stone-900 group-hover:underline">{t.title}</span>
                <ChevronRight size={20} aria-hidden="true" className="flex-shrink-0 text-stone-400" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="grid min-w-0 content-between gap-14">
        <div>
          <h2 className={sectionTitle}>টিউশনি লাগবে? নাকি টিউটর?</h2>
          <p className={lead}>বাসার কাছের টিউশনি দেখো। টিউটর লাগলে ফ্রিতে পোস্ট করো।</p>
          <div className="mt-4 flex flex-wrap gap-x-8">
            <Link to="/tuitions" className={textLink}>টিউশনি দেখো</Link>
            <Link to="/tuitions/new" className={textLink}>টিউটর চেয়ে পোস্ট করো</Link>
          </div>
        </div>
        <div>
          <h2 className={sectionTitle}>কী কী বই পড়েছ?</h2>
          <p className={lead}>নিজের বুকশেলফ সাজাও, ছবি বানিয়ে বন্ধুদের দেখাও।</p>
          <Link to="/bookshelf" className={`${textLink} mt-4`}>
            বুকশেলফ সাজাও
          </Link>
        </div>
      </div>
    </div>
  </section>
);

const Home = () => {
  const [group, setGroup] = useState<Group>(readGroup);
  const choose = (g: Group) => {
    saveGroup(g);
    setGroup(g);
  };

  return (
    <main className="bg-white font-sans text-stone-900 antialiased">
      <Start group={group} onChoose={choose} />
      <Eligibility />
      <Ict />
      <Books />
      <Jobs />
      <More />
    </main>
  );
};

export default Home;
