/* Hallmark · redesign: full · scope: page · theme: brand · signature: the board that changes with what you study · dropped the category ticker, the benefits list, /booklists, /questions (both empty today) · v2.0.0 */
import { memo, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useGetProductsQuery } from "../../redux/features/book/bookApi";
import { useGetJobsQuery, useGetNoticesQuery, noticeTypeLabel, type Notice } from "../../redux/features/notice/noticeApi";
import { IProduct } from "../../types/interface";
import { bnNumber } from "../../i18n/labels";
import SearchBox from "../../components/search/SearchBox";
import { TOOLS } from "../tools/toolsList";
import JobCard, { primary, secondary } from "../jobs/JobCard";
import { employerOf, jobHeadline } from "../jobs/jobFacts";
import { daysLeft, shortDate } from "../notices/noticeDates";
import { GROUPS, readGroup, saveGroup, type Group } from "./groups";

const container = "mx-auto w-full max-w-6xl px-4 sm:px-6";
const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2";
const sectionTitle = "min-w-0 break-words font-display text-3xl font-bold leading-tight text-stone-900 sm:text-4xl";
const textLink = `inline-flex min-h-11 flex-shrink-0 items-center rounded text-base font-semibold text-stone-900 underline decoration-amber-500 decoration-2 underline-offset-4 hover:decoration-stone-900 ${focus}`;

const PRICE_FORMATTER = new Intl.NumberFormat("en-BD");
const formatPrice = (price: number) => `৳${PRICE_FORMATTER.format(price)}`;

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

const optimizeCloudinaryImage = (url: string, width = 360) => {
    if (!url || !url.includes("res.cloudinary.com") || !url.includes("/image/upload/")) {
        return url;
    }
    return url.replace(
        "/image/upload/",
        `/image/upload/f_auto,q_auto:eco,w_${width},c_limit/`
    );
};

const getProductImageSrcSet = (url: string) => {
    if (!url || !url.includes("res.cloudinary.com") || !url.includes("/image/upload/")) {
        return undefined;
    }
    return [240, 360, 480]
        .map((w) => `${optimizeCloudinaryImage(url, w)} ${w}w`)
        .join(", ");
};

// Defers the listings request until the section is close to the viewport,
// so it does not compete with the hero on first load.
const useNearViewport = <T extends HTMLElement>(rootMargin = "700px") => {
    const ref = useRef<T | null>(null);
    const [shouldLoad, setShouldLoad] = useState(false);

    useEffect(() => {
        if (shouldLoad) return;
        const element = ref.current;
        if (!element) return;

        if (!("IntersectionObserver" in window)) {
            setShouldLoad(true);
            return;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) {
                    setShouldLoad(true);
                    observer.disconnect();
                }
            },
            { rootMargin, threshold: 0 }
        );
        observer.observe(element);
        return () => observer.disconnect();
    }, [rootMargin, shouldLoad]);

    return { ref, shouldLoad };
};

/* ── What you study, and what is new for you ─────────────────────────── */

const NoticeLine = ({ notice }: { notice: Notice }) => (
  <li className="border-t border-stone-200 first:border-t-0">
    <a href={notice.url} target="_blank" rel="noopener noreferrer" className={`group block rounded py-3 ${focus}`}>
      <span className="line-clamp-2 break-words text-base font-semibold leading-snug text-stone-900 group-hover:underline">{notice.title}</span>
      <span className="mt-1 flex flex-wrap gap-x-3 text-sm text-stone-600">
        <span>{shortDate(notice.noticeDate)}</span>
        {notice.type !== "other" && <span className="font-semibold text-stone-900">{noticeTypeLabel(notice.type)}</span>}
        <span>{notice.sourceName}</span>
      </span>
    </a>
  </li>
);

const JobLine = ({ job }: { job: Notice }) => (
  <li className="border-t border-stone-200 first:border-t-0">
    <Link to={`/jobs/${job._id}`} className={`group block rounded py-3 ${focus}`}>
      <span className="line-clamp-2 break-words text-base font-semibold leading-snug text-stone-900 group-hover:underline">{jobHeadline(job)}</span>
      <span className="mt-1 flex flex-wrap gap-x-3 text-sm text-stone-600">
        <span>{employerOf(job)}</span>
        {!!job.posts && <span className="font-semibold text-stone-900">{bnNumber(job.posts)}টি পদ</span>}
        {job.deadline && <span>{daysLeft(job.deadline) > 0 ? `${bnNumber(daysLeft(job.deadline))} দিন বাকি` : "আজ শেষ দিন"}</span>}
      </span>
    </Link>
  </li>
);

const LINES = 4;
// Office letters matter to few students, so they only fill what is left.
const usefulFirst = (list: Notice[]) => [...list.filter((n) => n.type !== "other"), ...list.filter((n) => n.type === "other")].slice(0, LINES);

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
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-bold text-stone-900">{forJobs ? "এখন আবেদন চলছে" : "নতুন নোটিশ"}</h2>
        <Link to={all} className={textLink}>
          সব দেখো
        </Link>
      </div>
      {/* The height is held, so changing the group doesn't make the page jump. */}
      <div className="min-h-[23.5rem]" aria-busy={isFetching}>
        {lines.length > 0 ? (
          <ul>{lines.map((n) => (forJobs ? <JobLine key={n._id} job={n} /> : <NoticeLine key={n._id} notice={n} />))}</ul>
        ) : isError ? (
          <p className="py-3 text-base text-stone-600">
            লোড হলো না।{" "}
            <button type="button" onClick={() => refetch()} className={textLink}>
              আবার চেষ্টা করো
            </button>
          </p>
        ) : isFetching ? (
          <ul aria-label="লোড হচ্ছে">
            {Array.from({ length: LINES }, (_, i) => (
              <li key={i} className="border-t border-stone-200 py-4 first:border-t-0">
                <span className="block h-4 w-5/6 rounded bg-stone-200" />
                <span className="mt-3 block h-3 w-2/5 rounded bg-stone-200" />
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-3 text-base text-stone-600">আপাতত নতুন কিছু নেই।</p>
        )}
      </div>
    </div>
  );
};

const Start = ({ group, onChoose }: { group: Group; onChoose: (g: Group) => void }) => (
  <section className={`${container} pb-12 pt-8 sm:pb-16 sm:pt-14`}>
    <div className="grid gap-x-12 gap-y-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-end">
      <div className="min-w-0">
        <h1 className="font-display text-[2.75rem] font-extrabold leading-[1.1] text-stone-900 sm:text-7xl">তুমি কিসে পড়ো?</h1>
        <p className="mt-4 max-w-xl text-lg leading-relaxed text-stone-600">SSC, HSC, ভার্সিটি নাকি চাকরির প্রস্তুতি? সিলেক্ট করো, তোমার যা যা লাগবে দেখিয়ে দিচ্ছি।</p>
      </div>
      <SearchBox id="home-search" placeholder="কোন বই খুঁজছ?" />
    </div>

    <div role="group" aria-label="তুমি কিসে পড়ো?" className="mt-6 flex flex-wrap gap-2 sm:mt-8">
      {GROUPS.map((g) => {
        const on = g.value === group.value;
        return (
          <button
            key={g.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChoose(g)}
            className={`min-h-12 rounded-xl border px-4 text-base font-semibold transition-colors sm:px-5 sm:text-lg ${focus} ${
              on ? "border-amber-400 bg-amber-400 text-stone-900" : "border-stone-300 bg-white text-stone-900 hover:border-stone-900"
            }`}
          >
            {g.name}
          </button>
        );
      })}
    </div>

    <div className="mt-5 grid gap-x-12 gap-y-6 rounded-2xl border border-stone-200 bg-white p-4 sm:p-7 lg:grid-cols-2">
      <div className="min-w-0 lg:order-2">
        <h2 className="flex min-h-11 items-center text-xl font-bold text-stone-900">{group.title}</h2>
        <ul>
          {group.links.map((l) => (
            <li key={l.to} className="border-t border-stone-200 first:border-t-0">
              <Link to={l.to} className={`group flex min-h-[4.5rem] items-center gap-3 rounded py-2 ${focus}`}>
                <l.icon size={22} aria-hidden="true" className="flex-shrink-0 text-stone-600" />
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-semibold leading-snug text-stone-900 group-hover:underline">{l.name}</span>
                  <span className="block text-sm leading-snug text-stone-600">{l.text}</span>
                </span>
                <ChevronRight size={18} aria-hidden="true" className="flex-shrink-0 text-stone-500" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <Fresh group={group} />
    </div>
  </section>
);

/* ── Books ───────────────────────────────────────────────────────────── */

const categories = [
  { label: "একাডেমিক", slug: "Academic" },
  { label: "কল্পকাহিনী", slug: "Fiction" },
  { label: "বিজ্ঞান", slug: "Science" },
  { label: "প্রযুক্তি", slug: "Technology" },
  { label: "সেলফ-হেল্প", slug: "Self-Help" },
  { label: "ব্যবসা", slug: "Business" },
  { label: "ধর্মীয়", slug: "Religion" },
  { label: "শিশুতোষ", slug: "Children" },
];

const Book = memo(({ product }: { product: IProduct }) => {
  const image = product.images?.[0] || "";
  const original = getOriginalPrice(product);
  // Some listings point at pictures that are gone; the title stands in.
  const [failed, setFailed] = useState(false);

  return (
    <li className="min-w-0">
      <Link to={`/products/${product.slug}`} className={`group block rounded-xl ${focus}`}>
        <span className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-xl bg-stone-200">
          {image && !failed ? (
            <img
              onError={() => setFailed(true)}
              src={optimizeCloudinaryImage(image, 360)}
              srcSet={getProductImageSrcSet(image)}
              sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 180px"
              width={360}
              height={480}
              loading="lazy"
              decoding="async"
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="line-clamp-4 p-4 text-center font-display text-lg font-bold leading-snug text-stone-700">{product.title}</span>
          )}
        </span>
        <span className="mt-3 line-clamp-2 break-words text-base font-semibold leading-snug text-stone-900 group-hover:underline">{product.title}</span>
        <span className="mt-1 flex items-baseline gap-2 font-display text-xl font-bold text-stone-900">
          {formatPrice(product.price.basePrice)}
          {original !== null && <s className="text-sm font-normal text-stone-600">{formatPrice(original)}</s>}
        </span>
        {isOutOfStock(product) && <span className="text-sm text-stone-600">স্টক শেষ</span>}
      </Link>
    </li>
  );
});
Book.displayName = "Book";

const booksGrid = "mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-6";

const Books = () => {
  const { ref, shouldLoad } = useNearViewport<HTMLElement>();
  const { data, isLoading, isError, refetch } = useGetProductsQuery({ limit: 6, sortBy: "createdAt", sortOrder: "desc" }, { skip: !shouldLoad });
  const books: IProduct[] = data?.data?.data ?? [];
  const total: number = data?.data?.meta?.total ?? 0;

  return (
    <section ref={ref} className="border-t border-stone-200 bg-white">
      <div className={`${container} py-14 sm:py-20`}>
        <h2 className={sectionTitle}>কম দামে বই কিনো, পড়া শেষে বেচে দাও</h2>
        {isError ? (
          <p className="mt-6 text-base text-stone-600">
            বইগুলো লোড হলো না।{" "}
            <button type="button" onClick={() => refetch()} className={textLink}>
              আবার চেষ্টা করো
            </button>
          </p>
        ) : !shouldLoad || isLoading ? (
          <ul aria-label="বই লোড হচ্ছে" className={booksGrid}>
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i}>
                <span className="block aspect-[3/4] rounded-xl bg-stone-200" />
                <span className="mt-3 block h-4 w-4/5 rounded bg-stone-200" />
                <span className="mt-3 block h-4 w-1/3 rounded bg-stone-200" />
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
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link to="/books" className={`${primary} px-6`}>
            {total > 6 ? `সব বই দেখো (${bnNumber(total)}টা)` : "সব বই দেখো"}
          </Link>
          <ul className="flex flex-wrap gap-x-5">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link to={`/books?category=${encodeURIComponent(c.slug)}`} className={`inline-flex min-h-11 items-center rounded text-base text-stone-700 hover:text-stone-900 hover:underline ${focus}`}>
                  {c.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};

/* ── Selling ─────────────────────────────────────────────────────────── */

const steps = [
  { title: "অ্যাকাউন্ট খোলো", text: "ইমেইল দিয়ে, একদম ফ্রি।" },
  { title: "ছবি তুলে পোস্ট করো", text: "বইয়ের ছবি, কন্ডিশন আর দাম দিলেই হলো।" },
  { title: "টাকা বুঝে নাও", text: "অর্ডার এলে ডেলিভারি আর পেমেন্টের ঝামেলা আমাদের।" },
];

const Sell = () => (
  <section className="scheme-fixed bg-stone-900">
    <div className={`${container} grid gap-x-16 gap-y-10 py-14 sm:py-20 lg:grid-cols-2`}>
      <div className="min-w-0">
        <h2 className="break-words font-display text-4xl font-bold leading-snug text-white sm:text-5xl">পুরনো বই বাসায় পড়ে আছে? বেচে দাও!</h2>
        <p className="mt-4 max-w-md text-lg leading-relaxed text-stone-300">বই পোস্ট করতে কোনো টাকা লাগে না। পেমেন্ট ক্যাশ অন ডেলিভারি বা বিকাশে, ডেলিভারি চার্জ ৳৭০ থেকে।</p>
        <Link to="/user/add-product" className="mt-7 inline-flex min-h-12 items-center rounded-xl bg-amber-400 px-6 text-base font-semibold text-stone-900 transition-colors hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
          ফ্রিতে বই পোস্ট করো
        </Link>
      </div>
      <ol className="min-w-0">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-5 border-t border-stone-700 py-5 first:border-t-0 first:pt-0">
            <span aria-hidden="true" className="w-8 flex-shrink-0 font-display text-4xl font-bold leading-none text-amber-400">{bnNumber(i + 1)}</span>
            <div>
              <h3 className="text-xl font-bold leading-snug text-white">{s.title}</h3>
              <p className="mt-1 text-base leading-relaxed text-stone-300">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  </section>
);

/* ── Jobs ────────────────────────────────────────────────────────────── */

const JOBS_LINK = "/jobs?sector=govt&education=hsc";

const Jobs = () => {
  const { ref, shouldLoad } = useNearViewport<HTMLElement>();
  const { data, isError } = useGetJobsQuery({ sector: "govt", education: "hsc" }, { skip: !shouldLoad });
  const jobs = (data?.data.data ?? []).slice(0, 3);
  // Nothing open, or the list didn't load: the board above still links to jobs.
  if (isError || (data && !jobs.length)) return null;

  return (
    <section ref={ref} className={`${container} py-14 sm:py-20`}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 className={sectionTitle}>HSC পাসেই সরকারি চাকরি</h2>
        <Link to={JOBS_LINK} className={textLink}>
          সব সার্কুলার দেখো
        </Link>
      </div>
      {jobs.length ? (
        <ul className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {jobs.map((j) => (
            <JobCard key={j._id} job={j} />
          ))}
        </ul>
      ) : (
        <div className="mt-6 min-h-[24rem]" aria-busy="true" />
      )}
    </section>
  );
};

/* ── Tuition and tools ───────────────────────────────────────────────── */

const Tuition = () => (
  <section className="border-t border-stone-200 bg-white">
    <div className={`${container} flex flex-col gap-6 py-12 sm:py-14 lg:flex-row lg:items-center lg:justify-between`}>
      <div className="min-w-0">
        <h2 className={sectionTitle}>টিউশনি লাগবে? নাকি টিউটর?</h2>
        <p className="mt-2 text-lg leading-relaxed text-stone-600">বাসার কাছের টিউশনি দেখো। টিউটর লাগলে ফ্রিতে পোস্ট করো।</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link to="/tuitions" className={`${primary} px-6`}>
          টিউশনি দেখো
        </Link>
        <Link to="/tuitions/new" className={`${secondary} px-6`}>
          টিউটর লাগবে
        </Link>
      </div>
    </div>
  </section>
);

const Tools = () => (
  <section className="border-t border-stone-200">
    <div className={`${container} py-14 sm:py-20`}>
      <h2 className={sectionTitle}>
        <Link to="/tools" className={`inline-block rounded py-1.5 hover:underline ${focus}`}>
          দরকারি টুলস
        </Link>
      </h2>
      <ul className="mt-4 grid gap-x-12 sm:grid-cols-2">
        {TOOLS.map((t) => (
          <li key={t.path} className="border-b border-stone-200">
            <Link to={t.path} className={`group flex min-h-14 items-center gap-4 rounded py-3 ${focus}`}>
              <t.icon size={22} aria-hidden="true" className="flex-shrink-0 text-stone-600" />
              <span className="min-w-0 flex-1 text-lg font-semibold leading-snug text-stone-900 group-hover:underline">{t.title}</span>
              <ChevronRight size={18} aria-hidden="true" className="flex-shrink-0 text-stone-500" />
            </Link>
          </li>
        ))}
      </ul>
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
    <main className="bg-stone-50 font-sans text-stone-900 antialiased">
      <Start group={group} onChoose={choose} />
      <Books />
      <Sell />
      <Jobs />
      <Tuition />
      <Tools />
    </main>
  );
};

export default Home;
