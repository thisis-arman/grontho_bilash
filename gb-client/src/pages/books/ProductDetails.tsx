import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { BookOpen, ChevronLeft, ChevronRight, Phone, ShoppingCart } from "lucide-react";
import { useAppSelector } from "../../redux/hooks";
import { selectCurrentUser } from "../../redux/features/auth/authSlice";
import { useGetOwnedBooksQuery } from "../../redux/features/library/libraryApi";
import { useGetProductBySlugQuery, useGetProductsQuery } from "../../redux/features/book/bookApi";
import { useAddToCart } from "../cart/useAddToCart";
import { usePageMeta } from "../../utils/usePageMeta";
import { productJsonLd } from "../../utils/structuredData";
import Loader from "../../components/ui/Loader";
import { bnNumber, categoryLabel, categoryTitle, conditionLabel, taka } from "../../i18n/labels";
import { districtBn, shippingBetween, SHIPPING_RATES, useMyArea } from "../../utils/area";
import { IProduct } from "../../types/interface";
import { primary, secondary } from "../jobs/JobCard";
import ProductCard from "./ProductCard";
import { sized } from "./BookCover";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2";
const heading = "font-display text-2xl font-bold leading-snug text-stone-900 sm:text-3xl";
const LANGUAGES: Record<string, string> = { Bangla: "বাংলা", English: "ইংরেজি", Arabic: "আরবি", Hindi: "হিন্দি" };

// ── Pictures ────────────────────────────────────────────────────────────────
// Shown whole, never cropped: a buyer wants to see the real condition. Swipe
// on a phone, arrows or thumbnails elsewhere.
const Gallery = ({ images, title }: { images: string[]; title: string }) => {
  const strip = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);
  const [gone, setGone] = useState<string[]>([]);
  const shown = [...new Set(images)].filter((src) => !gone.includes(src));

  const show = (index: number) => {
    const el = strip.current;
    el?.scrollTo({ left: index * el.clientWidth, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  if (!shown.length) {
    return (
      <div className="flex aspect-[4/3] items-center justify-center rounded-2xl bg-stone-200 p-8 lg:aspect-square">
        <p className="break-words text-center font-display text-3xl font-bold leading-snug text-stone-700">{title}</p>
      </div>
    );
  }

  const arrow = `absolute top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl bg-white text-stone-900 disabled:opacity-40 sm:flex ${focus}`;
  return (
    <div className="min-w-0">
      <div className="relative overflow-hidden rounded-2xl bg-stone-200">
        <ul
          ref={strip}
          onScroll={(e) => setActive(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
          className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
        >
          {shown.map((src, i) => (
            <li key={src} className="aspect-square w-full flex-shrink-0 snap-center">
              <img
                src={sized(src, 1000)}
                alt={i === 0 ? title : `${title}, ছবি ${bnNumber(i + 1)}`}
                loading={i === 0 ? "eager" : "lazy"}
                onError={() => setGone((list) => [...list, src])}
                className="h-full w-full object-contain"
              />
            </li>
          ))}
        </ul>
        {shown.length > 1 && (
          <>
            <button type="button" onClick={() => show(active - 1)} disabled={active === 0} aria-label="আগের ছবি" className={`${arrow} left-3`}>
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => show(active + 1)} disabled={active >= shown.length - 1} aria-label="পরের ছবি" className={`${arrow} right-3`}>
              <ChevronRight size={20} aria-hidden="true" />
            </button>
            <p className="absolute bottom-3 right-3 rounded-lg bg-white px-2.5 py-1 text-sm font-semibold text-stone-900 sm:hidden">
              {bnNumber(active + 1)}/{bnNumber(shown.length)}
            </p>
          </>
        )}
      </div>
      {shown.length > 1 && (
        <ul className="mt-3 hidden flex-wrap gap-2 sm:flex">
          {shown.map((src, i) => (
            <li key={src}>
              <button
                type="button"
                onClick={() => show(i)}
                aria-label={`ছবি ${bnNumber(i + 1)} দেখো`}
                aria-current={i === active}
                className={`h-16 w-16 overflow-hidden rounded-xl border-2 bg-stone-200 ${focus} ${i === active ? "border-amber-400" : "border-transparent hover:border-stone-400"}`}
              >
                <img src={sized(src, 160)} alt="" loading="lazy" className="h-full w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

// ── More from the same shelf ────────────────────────────────────────────────
const MoreBooks = ({ category, not }: { category: string; not: string }) => {
  const { data } = useGetProductsQuery({ category, limit: 5 });
  const books = ((data?.data?.data ?? []) as IProduct[]).filter((b) => b._id !== not).slice(0, 4);
  if (!books.length) return null;
  return (
    <section className="mt-14 border-t border-stone-200 pt-10">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <h2 className={heading}>আরও {categoryTitle(category)}</h2>
        <Link
          to={`/books?category=${encodeURIComponent(category)}`}
          className={`inline-flex min-h-11 items-center rounded text-base font-semibold text-stone-900 underline decoration-amber-500 decoration-2 underline-offset-4 hover:decoration-stone-900 ${focus}`}
        >
          সব দেখো
        </Link>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
        {books.map((b) => (
          <ProductCard key={b._id} product={b} />
        ))}
      </div>
    </section>
  );
};

const ProductDetails = () => {
  const { slug } = useParams<{ slug: string }>();
  const { data: response, isLoading, error, refetch } = useGetProductBySlugQuery(slug!);
  const { add, inCart } = useAddToCart();
  const navigate = useNavigate();
  const user = useAppSelector(selectCurrentUser);
  const home = useMyArea();

  const product = response?.data;
  // A digital book the user already bought opens in the reader instead.
  const { data: owned } = useGetOwnedBooksQuery(undefined, { skip: !user || product?.productType !== "Digital" });
  const ownedStatus = product?._id ? owned?.data?.[product._id] : undefined;

  // Called before any early return: hooks must run on every render.
  usePageMeta(
    product?.title,
    product
      ? `${product.bookMetadata?.author ? `লেখক: ${product.bookMetadata.author}। ` : ""}${conditionLabel(product.condition)} · ৳${product.price?.basePrice}। ${product.description ?? ""}`
      : undefined,
    product?.images?.[0],
    { type: "product", jsonLd: product ? productJsonLd(product) : null }
  );

  if (isLoading) {
    return (
      <div className="bg-stone-50">
        <Loader label="বইটা আনা হচ্ছে…" />
      </div>
    );
  }

  if (!product) {
    const missing = (error as { status?: number } | undefined)?.status === 404;
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center bg-stone-50 px-4 text-center">
        <h1 className={heading}>{missing ? "বইটা আর নেই" : "বইটা লোড হলো না"}</h1>
        <p className="mt-2 text-base text-stone-600">{missing ? "হয়তো বিক্রি হয়ে গেছে, বা বিক্রেতা সরিয়ে নিয়েছে।" : "নেট ঠিক আছে তো? আরেকবার চেষ্টা করো।"}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {!missing && (
            <button type="button" onClick={() => refetch()} className={`${primary} px-6`}>
              আবার চেষ্টা করো
            </button>
          )}
          <Link to="/books" className={`${missing ? primary : secondary} px-6`}>
            অন্য বই দেখো
          </Link>
        </div>
      </div>
    );
  }

  const isDigital = product.productType === "Digital";
  const isOut = product.stockStatus === "Out of Stock";
  const { basePrice, discountPrice, isNegotiable } = product.price;
  const book = product.bookMetadata;
  const file = product.digitalDetails;
  const study = product.academicMetadata;
  const inBag = !!inCart(product._id);

  const act = () => {
    if (ownedStatus === "ready") return navigate(`/read/${product._id}`);
    if (ownedStatus === "awaiting") return navigate("/user/library");
    if (inBag) return navigate("/cart");
    add(product);
  };
  const actLabel =
    ownedStatus === "ready" ? "এখনই পড়ো" : ownedStatus === "awaiting" ? "পেমেন্ট চেক হচ্ছে" : inBag ? "ব্যাগে আছে, অর্ডার করো" : "ব্যাগে রাখো";
  const ActIcon = ownedStatus === "ready" ? BookOpen : ShoppingCart;
  const buyButton = (className: string) => (
    <button type="button" onClick={act} disabled={isOut && !ownedStatus} className={`${primary} gap-2 disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-600 ${className}`}>
      {isOut && !ownedStatus ? (
        "স্টক শেষ"
      ) : (
        <>
          <ActIcon size={20} aria-hidden="true" className="flex-shrink-0" />
          {actLabel}
        </>
      )}
    </button>
  );

  const { allowShipping, allowPickup } = product.fulfillmentOptions ?? {};
  const delivery = isDigital
    ? "ডেলিভারি চার্জ নেই"
    : !allowShipping && allowPickup
      ? "নিজে গিয়ে আনতে হবে"
      : home
        ? `${districtBn(home.district)} জেলায় ডেলিভারি ${taka(shippingBetween(product.area, home))}`
        : `ডেলিভারি একই জেলায় ${taka(SHIPPING_RATES.inside)}, অন্য জেলায় ${taka(SHIPPING_RATES.outside)}`;

  const languages = ([] as string[]).concat(book?.language ?? []).map((l) => LANGUAGES[l] ?? l).join(", ");
  const facts: [string, string | undefined | null | false][] = [
    ["কন্ডিশন", !isDigital && conditionLabel(product.condition)],
    ["কোথায় আছে", !isDigital && product.location],
    ["কীভাবে পাবে", isDigital ? "সাইটেই পড়বে, “আমার লাইব্রেরি” থেকে" : [allowShipping && "কুরিয়ারে", allowPickup && "নিজে গিয়ে"].filter(Boolean).join(" বা ")],
    ["ফাইল", isDigital && [file?.fileType, file?.pages && `${bnNumber(file.pages)} পৃষ্ঠা`, file?.fileSize && (/[a-z]/i.test(file.fileSize) ? file.fileSize : `${file.fileSize} MB`)].filter(Boolean).join(", ")],
    ["এডিশন", book?.edition?.trim()],
    ["প্রকাশক", book?.publisher],
    ["সাল", book?.publicationYear && bnNumber(book.publicationYear)],
    ["ভাষা", languages],
    ["কোর্স", [study?.courseTitle, study?.courseCode && `(${study.courseCode})`].filter(Boolean).join(" ")],
    ["প্রোগ্রাম", [study?.program, study?.departmentName, study?.year && `${["", "১ম", "২য়", "৩য়", "৪র্থ", "৫ম"][study.year] ?? bnNumber(study.year)} বর্ষ`].filter(Boolean).join(", ")],
    ["ISBN", book?.isbn],
  ];

  const steps = isDigital
    ? [
        "বিকাশে টাকা পাঠিয়ে অর্ডার করো।",
        "আমরা পেমেন্ট চেক করি। সাধারণত কয়েক ঘণ্টা লাগে।",
        "তারপর “আমার লাইব্রেরি”-তে খুলে যাবে। ফোন বা কম্পিউটার, দুটোতেই পড়া যায়।",
      ]
    : [
        "অর্ডার করার সময় ডেলিভারি চার্জটা বিকাশে দাও।",
        "বইয়ের দাম দাও বই হাতে পেয়ে। চাইলে পুরোটাই আগে বিকাশে দিতে পারো।",
        "বই পেলে ছবি আর কন্ডিশনের সাথে মিলিয়ে নাও। কোনো ঝামেলা হলে আমাদের জানাও।",
      ];

  return (
    <div className="min-h-screen bg-stone-50 pb-28 md:pb-20">
      <div className="mx-auto w-full max-w-6xl px-4 pt-3 sm:px-6 sm:pt-6">
        <Link
          to={product.category ? `/books?category=${encodeURIComponent(product.category)}` : "/books"}
          className={`inline-flex min-h-11 items-center gap-1 rounded text-base font-semibold text-stone-700 hover:text-stone-900 hover:underline ${focus}`}
        >
          <ChevronLeft size={18} aria-hidden="true" />
          {product.category ? categoryLabel(product.category) : "সব বই"}
        </Link>

        <div className="mt-2 grid gap-x-12 gap-y-6 md:grid-cols-2">
          <Gallery key={product._id} images={product.images ?? []} title={product.title} />

          <div className="min-w-0">
            <h1 className="break-words font-display text-3xl font-extrabold leading-tight text-stone-900 sm:text-4xl">{product.title}</h1>
            {book?.author && <p className="mt-2 text-lg text-stone-600">{book.author}</p>}

            <p className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-display text-4xl font-extrabold text-stone-900 sm:text-5xl">{taka(basePrice)}</span>
              {(discountPrice ?? 0) > basePrice && <s className="text-xl text-stone-600">{taka(discountPrice)}</s>}
              {isNegotiable && <span className="text-base font-semibold text-emerald-700">দরদাম চলবে</span>}
            </p>
            <p className="mt-1 text-base text-stone-600">{delivery}</p>

            {buyButton("mt-6 hidden min-h-14 w-full text-lg md:inline-flex")}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-y border-stone-200 py-4">
              <p className="min-w-0 text-base text-stone-600">
                বিক্রেতা
                <span className="block break-words text-lg font-semibold leading-snug text-stone-900">{product.seller?.name ?? "নাম দেওয়া নেই"}</span>
              </p>
              {!product.isContactHidden && product.seller?.contactNo && (
                <a href={`tel:${product.seller.contactNo}`} className={`${secondary} gap-2 px-4`}>
                  <Phone size={18} aria-hidden="true" />
                  {bnNumber(product.seller.contactNo.replace(/^\+?88/, ""))}
                </a>
              )}
            </div>

            <dl className="mt-3">
              {facts.map(([label, value]) =>
                value ? (
                  <div key={label} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3 py-1.5 text-base">
                    <dt className="text-stone-600">{label}</dt>
                    <dd className="break-words font-semibold text-stone-900">{value}</dd>
                  </div>
                ) : null
              )}
            </dl>
          </div>
        </div>

        <div className="mt-10 grid gap-x-12 gap-y-10 border-t border-stone-200 pt-10 md:grid-cols-2">
          <section className="min-w-0">
            <h2 className={heading}>{isDigital ? "কী আছে এতে" : "বইটা নিয়ে"}</h2>
            <p className="mt-3 max-w-prose whitespace-pre-line break-words text-base leading-relaxed text-stone-700">{product.description}</p>
          </section>
          <section className="min-w-0">
            <h2 className={heading}>কীভাবে কিনবে</h2>
            <ol className="mt-2">
              {steps.map((step, i) => (
                <li key={step} className="flex gap-4 border-t border-stone-200 py-4 first:border-t-0">
                  <span aria-hidden="true" className="w-6 flex-shrink-0 font-display text-2xl font-bold leading-tight text-stone-900">{bnNumber(i + 1)}</span>
                  <span className="text-base leading-relaxed text-stone-700">{step}</span>
                </li>
              ))}
            </ol>
            <Link to="/contact" className={`inline-flex min-h-11 items-center rounded text-base font-semibold text-stone-900 underline decoration-amber-500 decoration-2 underline-offset-4 ${focus}`}>
              কিছু জানার আছে? আমাদের বলো
            </Link>
          </section>
        </div>

        {product.category && <MoreBooks category={product.category} not={product._id} />}
      </div>

      {/* Phones: the price and the button stay within thumb reach. */}
      <div
        className="fixed inset-x-0 bottom-0 z-20 flex items-center gap-4 border-t border-stone-200 bg-white px-4 pt-3 md:hidden"
        style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      >
        <p className="font-display text-2xl font-extrabold text-stone-900">{taka(basePrice)}</p>
        {buyButton("min-h-12 flex-1")}
      </div>
    </div>
  );
};

export default ProductDetails;
