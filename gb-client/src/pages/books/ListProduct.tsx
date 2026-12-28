import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axios from "axios";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { useAppSelector } from "../../redux/hooks";
import type { RootState } from "../../redux/store";
import { API_BASE_URL } from "../../config/api";
import { compressImage } from "../../utils/compressImage";
import CoursePicker, { type AcademicChoice } from "../../components/courses/CoursePicker";
import DigitalFileInput, { type DigitalFile } from "../../components/digital/DigitalFileInput";
import AreaSelects from "../../components/AreaSelects";
import { errorMessage } from "../../components/dashboard/ui";
import { chip, focus, inputClass } from "../../components/ui/page";
import { useGetBookRequestQuery } from "../../redux/features/bookRequest/bookRequestApi";
import { useCreateProductMutation } from "../../redux/features/book/bookApi";
import { Area, districtBn, upazilaBn, useMyArea } from "../../utils/area";
import { bnNumber, categoryLabel, conditionLabel, taka } from "../../i18n/labels";
import BookCover from "./BookCover";

// Sell a book, note or PDF: what it is, then price and place, then a last look.
// Nothing is filled in on the seller's behalf: a guess (condition, language,
// year) would be shown to buyers as a fact.

// The English values are what the API stores.
const CATEGORIES = ["Academic", "Study Materials", "Exam Suggestions", "Fiction", "Non-Fiction", "Science", "Technology", "Religion", "Children", "Self-Help", "Business", "Other"];
// Categories where "which course is it for?" makes sense.
const COURSE_CATEGORIES = ["Academic", "Study Materials", "Exam Suggestions"];
const CONDITIONS = [
  { value: "New", hint: "একদম পড়া হয়নি" },
  { value: "Like New", hint: "পড়া হয়েছে, কিন্তু বোঝা যায় না" },
  { value: "Used", hint: "দাগ বা ভাঁজ আছে" },
];
const LANGUAGES: [string, string][] = [
  ["Bangla", "বাংলা"],
  ["English", "ইংরেজি"],
  ["English & Bangla", "বাংলা আর ইংরেজি"],
  ["Arabic", "আরবি"],
  ["Other", "অন্যান্য"],
];
const LINK_FORMATS: [string, string][] = [["PDF", "PDF"], ["EPUB", "EPUB"], ["MOBI", "MOBI"], ["MP3", "MP3"], ["Other", "অন্যান্য"]];
// One tap adds the line to the description.
const QUICK_LINES = ["সব পাতা ঠিক আছে।", "ভেতরে কোনো দাগ নেই।", "কিছু জায়গায় দাগানো আছে।", "মলাট একটু ছেঁড়া।"];
const STEPS = ["বইটা কী", "দাম আর ঠিকানা", "দেখে নাও"];
const MAX_PHOTOS = 6;
const DRAFT_KEY = "gb_sell_draft";

const EMPTY = {
  productType: "Physical" as "Physical" | "Digital",
  images: [] as string[],
  title: "",
  author: "",
  category: "",
  academic: {} as AcademicChoice,
  publisher: "",
  edition: "",
  publicationYear: "",
  language: "",
  isbn: "",
  price: "",
  newPrice: "",
  isNegotiable: false,
  condition: "",
  quantity: "১",
  description: "",
  // undefined: use the area this person already set in the shop.
  area: undefined as Area | null | undefined,
  village: "",
  allowShipping: true,
  allowPickup: true,
  isContactHidden: false,
  digitalFile: null as DigitalFile | null,
  downloadUrl: "",
  fileType: "",
};
type Form = typeof EMPTY;

const readDraft = (): Form => {
  try {
    return { ...EMPTY, ...JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "{}") };
  } catch {
    return EMPTY;
  }
};

// "১,২৫০" and "1250.50" both work. NaN when it isn't a number.
const parseAmount = (value: string) => {
  const plain = value.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/[৳,\s]/g, "");
  return /^\d+(\.\d+)?$/.test(plain) ? Number(plain) : NaN;
};

const primary = `inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-amber-400 px-6 text-base font-semibold text-stone-950 transition-colors hover:bg-amber-300 disabled:opacity-60 ${focus}`;
const secondary = `inline-flex min-h-12 items-center justify-center rounded-xl border border-stone-300 bg-white px-5 text-base font-semibold text-stone-900 transition-colors hover:border-stone-500 disabled:opacity-60 ${focus}`;
const plainButton = `inline-flex min-h-11 items-center rounded-lg px-1 text-base font-semibold text-stone-900 underline decoration-amber-500 decoration-2 underline-offset-4 ${focus}`;
const heading = "font-display text-xl font-bold text-stone-900 sm:text-2xl";
const labelClass = "mb-2 block text-base font-semibold text-stone-900";

const Problem = ({ id, text }: { id?: string; text?: string }) =>
  text ? (
    <p id={id} role="alert" data-problem className="mt-2 scroll-mt-40 text-base font-semibold text-red-700">
      {text}
    </p>
  ) : null;
const Hint = ({ children }: { children: ReactNode }) => <p className="mt-2 text-base leading-relaxed text-stone-600">{children}</p>;

const Field = ({ id, label, optional, hint, error, children }: { id: string; label: string; optional?: boolean; hint?: string; error?: string; children: ReactNode }) => (
  <div className="min-w-0">
    <label htmlFor={id} className={labelClass}>
      {label}
      {optional && <span className="font-normal text-stone-600"> (না দিলেও চলবে)</span>}
    </label>
    {children}
    <Problem id={`${id}-problem`} text={error} />
    {hint && <Hint>{hint}</Hint>}
  </div>
);

const Tick = ({ checked, onChange, title, hint }: { checked: boolean; onChange: (on: boolean) => void; title: string; hint?: string }) => (
  <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className={`mt-0.5 h-6 w-6 flex-shrink-0 cursor-pointer rounded border-stone-400 text-stone-900 accent-stone-900 ${focus}`} />
    <span>
      <span className="block text-base font-semibold text-stone-900">{title}</span>
      {hint && <span className="block text-base text-stone-600">{hint}</span>}
    </span>
  </label>
);

const ListProduct = () => {
  const token = useAppSelector((state: RootState) => state.auth.token);
  const home = useMyArea();
  const [createProduct, { isLoading: posting }] = useCreateProductMutation();

  // Came from a "বই চাই" post: this listing answers it.
  const [params, setParams] = useSearchParams();
  const requestId = params.get("request") ?? "";
  const { data: requestData } = useGetBookRequestQuery(requestId, { skip: !requestId });
  const wanted = requestId ? requestData?.data : undefined;

  const [form, setForm] = useState<Form>(readDraft);
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [posted, setPosted] = useState<{ title: string; slug?: string; told?: number } | null>(null);
  const top = useRef<HTMLHeadingElement>(null);

  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));
  const isDigital = form.productType === "Digital";
  const area = form.area === undefined ? home : form.area;
  const areaLabel = area ? [upazilaBn(area), districtBn(area.district)].filter(Boolean).join(", ") : "";
  const price = parseAmount(form.price);
  const newPrice = parseAmount(form.newPrice);
  const quantity = parseAmount(form.quantity);

  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(form));
    } catch {
      // Private mode: the draft just isn't kept across reloads.
    }
  }, [form]);

  // Fills in the name they asked for, but never over a half-written post.
  useEffect(() => {
    if (wanted) setForm((f) => (f.title.trim() || f.images.length ? f : { ...f, title: wanted.title }));
  }, [wanted]);

  /* ── What is still missing, per step ─────────────────────────────────── */

  const link = form.downloadUrl.trim();
  const problems: Record<string, string>[] = [
    {
      images: form.images.length ? "" : "অন্তত একটা ছবি দাও।",
      title: form.title.trim().length >= 3 ? "" : "বইয়ের নাম লেখো।",
      category: form.category ? "" : "কোন ধরনের বই, বলো।",
    },
    {
      file: !isDigital || form.digitalFile || link ? "" : "ফাইলটা আপলোড করো, নইলে নিচে লিংক দাও।",
      downloadUrl: isDigital && !form.digitalFile && link && !/^https?:\/\/\S+$/i.test(link) ? "লিংকটা https:// দিয়ে শুরু হতে হবে।" : "",
      fileType: isDigital && !form.digitalFile && link && !form.fileType ? "কী ধরনের ফাইল, বলো।" : "",
      condition: isDigital || form.condition ? "" : "বইটা কেমন আছে, বলো।",
      description: form.description.trim().length >= 10 ? "" : "এক-দুই লাইন লেখো।",
      price: price > 0 ? "" : "কত টাকায় বেচবে, লেখো।",
      newPrice: !form.newPrice.trim() || newPrice > 0 ? "" : "শুধু সংখ্যা লেখো।",
      quantity: isDigital || (Number.isInteger(quantity) && quantity >= 1) ? "" : "কমপক্ষে ১ কপি লাগবে।",
      area: isDigital || area?.upazila ? "" : area ? "উপজেলাটাও বলো।" : "কোন জেলা, বলো।",
      village: isDigital || form.village.trim().length >= 3 ? "" : "এলাকা বা রাস্তার নাম লেখো।",
      delivery: isDigital || form.allowShipping || form.allowPickup ? "" : "অন্তত একটায় টিক দাও।",
    },
    {},
  ];
  const isDone = (i: number) => !Object.values(problems[i]).some(Boolean);
  const error = (key: string) => (tried ? problems[step][key] : "");
  const invalid = (key: string, id: string) => (error(key) ? { "aria-invalid": true, "aria-describedby": `${id}-problem` } : {});
  const box = (key: string) => `${inputClass} min-w-0 ${error(key) ? "!border-red-500" : ""}`;

  const goTo = (next: number) => {
    setStep(next);
    setTried(false);
    setTimeout(() => {
      window.scrollTo({ top: 0 });
      top.current?.focus({ preventScroll: true });
    }, 0);
  };
  const showProblems = () => {
    setTried(true);
    setTimeout(() => {
      document.querySelector("[data-problem]")?.scrollIntoView({ block: "center" });
      document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus({ preventScroll: true });
    }, 0);
  };
  const next = () => (isDone(step) ? goTo(step + 1) : showProblems());
  const canOpen = (i: number) => i <= step || problems.slice(0, i).every((_, n) => isDone(n));

  /* ── Photos ──────────────────────────────────────────────────────────── */

  const addPhotos = async (files: File[]) => {
    const room = MAX_PHOTOS - form.images.length;
    if (files.length > room) toast.info(`সব মিলিয়ে ${bnNumber(MAX_PHOTOS)}টা ছবি দেওয়া যায়।`);
    const batch = files.slice(0, room);
    setUploading(batch.length);
    // One at a time, so the photos stay in the order they were picked.
    for (const original of batch) {
      try {
        const file = await compressImage(original);
        if (file.size > 4 * 1024 * 1024) {
          toast.error("একটা ছবি অনেক বড়। অন্য ছবি দাও।");
          continue;
        }
        const data = new FormData();
        data.append("image", file);
        const response = await axios.post(`${API_BASE_URL}/books/upload`, data, { headers: { Authorization: token ?? "" } });
        if (!response.data?.url) throw new Error("no url");
        setForm((f) => ({ ...f, images: [...f.images, response.data.url] }));
      } catch {
        toast.error("ছবিটা আপলোড হয়নি। আবার চেষ্টা করো।");
      } finally {
        setUploading((n) => n - 1);
      }
    }
  };
  const removePhoto = (url: string) => setForm((f) => ({ ...f, images: f.images.filter((i) => i !== url) }));
  const makeCover = (url: string) => setForm((f) => ({ ...f, images: [url, ...f.images.filter((i) => i !== url)] }));

  /* ── Post it ─────────────────────────────────────────────────────────── */

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    // Enter inside a box moves on, it never posts early.
    if (step < 2) return next();
    if (posting) return;

    const { academic } = form;
    const title = form.title.trim();
    const payload = {
      ...(wanted?.open && { requestId: wanted._id }),
      title,
      description: form.description.trim(),
      productType: form.productType,
      category: form.category,
      subcategory: form.category,
      price: {
        basePrice: price,
        isNegotiable: form.isNegotiable,
        ...(newPrice > price && !isDigital && { discountPrice: newPrice }),
      },
      condition: isDigital ? "Digital Content" : form.condition,
      images: form.images,
      location: isDigital ? "Digital" : [form.village.trim(), area?.upazila, area?.district, area?.division].filter(Boolean).join(", "),
      ...(!isDigital && area && { area, inventory: { quantity } }),
      isPublished: true,
      isContactHidden: form.isContactHidden,
      fulfillmentOptions: {
        allowPickup: !isDigital && form.allowPickup,
        allowShipping: !isDigital && form.allowShipping,
        isDigitalDelivery: isDigital,
      },
      bookMetadata: {
        ...(form.author.trim() && { author: form.author.trim() }),
        ...(form.publisher.trim() && { publisher: form.publisher.trim() }),
        ...(form.edition.trim() && { edition: form.edition.trim() }),
        ...(form.publicationYear && { publicationYear: Number(form.publicationYear) }),
        ...(form.language && { language: form.language }),
        ...(form.isbn.trim() && { isbn: form.isbn.trim() }),
      },
      ...(isDigital && {
        digitalDetails: form.digitalFile ? { file: form.digitalFile } : { downloadUrl: link, fileType: form.fileType },
      }),
      ...(COURSE_CATEGORIES.includes(form.category) &&
        (academic.program || academic.courseTitle) && {
          academicMetadata: {
            ...(academic.curriculum && { curriculum: academic.curriculum }),
            ...(academic.program && academic.program !== "OTHER" && { program: academic.program }),
            ...(academic.departmentName && { departmentName: academic.departmentName }),
            ...(academic.year && { year: academic.year }),
            ...(academic.courseCode && { courseCode: academic.courseCode }),
            ...(academic.courseTitle?.trim() && { courseTitle: academic.courseTitle.trim() }),
          },
        }),
    };

    try {
      const response = await createProduct(payload).unwrap();
      setPosted({ title, slug: response?.data?.slug, told: wanted?.open ? wanted.people : 0 });
      // The next book is a new one, not another answer to the same post.
      if (requestId) setParams({}, { replace: true });
      // Someone clearing a shelf posts several books from the same place.
      setForm({ ...EMPTY, area: form.area, village: form.village, isContactHidden: form.isContactHidden });
      goTo(0);
    } catch (err) {
      toast.error(errorMessage(err, "পোস্ট হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করো।"));
    }
  };

  const startOver = () => {
    if (!window.confirm("যা লিখেছ সব মুছে যাবে। মুছব?")) return;
    setForm(EMPTY);
    goTo(0);
  };

  if (posted) {
    return (
      <div className="mx-auto max-w-2xl py-6">
        <h1 ref={top} tabIndex={-1} className="font-display text-3xl font-bold text-stone-900 focus:outline-none">
          পোস্ট হয়ে গেছে
        </h1>
        <p className="mt-3 text-base leading-relaxed text-stone-700">
          “{posted.title}” এখন সবাই দেখতে পাচ্ছে। অর্ডার এলে “আমার বিক্রি” পেজে পাবে।
        </p>
        {!!posted.told && <p className="mt-2 text-base leading-relaxed text-stone-700">যে {bnNumber(posted.told)} জন বইটা চেয়েছিল, তাদের জানিয়ে দিচ্ছি।</p>}
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={() => setPosted(null)} className={primary}>আরেকটা বই দাও</button>
          {posted.slug && <Link to={`/products/${posted.slug}`} className={secondary}>বইটা দেখো</Link>}
          <Link to="/user/my-products" className={secondary}>আমার সব বই</Link>
        </div>
      </div>
    );
  }

  const year = new Date().getFullYear();
  const summary: { step: number; title: string; rows: [string, string][] }[] = [
    {
      step: 0,
      title: "বই",
      rows: [
        ["নাম", form.title.trim()],
        ["লেখক", form.author.trim()],
        ["ধরন", categoryLabel(form.category)],
        ["কোর্স", COURSE_CATEGORIES.includes(form.category) ? [form.academic.courseCode, form.academic.courseTitle].filter(Boolean).join(" ") : ""],
        ["প্রকাশনী", form.publisher.trim()],
        ["সংস্করণ", form.edition.trim()],
        ["সাল", form.publicationYear && bnNumber(form.publicationYear)],
        ["ভাষা", LANGUAGES.find(([v]) => v === form.language)?.[1] ?? ""],
        ["ISBN", form.isbn.trim()],
      ],
    },
    {
      step: 1,
      title: isDigital ? "দাম আর ফাইল" : "দাম আর ঠিকানা",
      rows: [
        ["দাম", price > 0 ? `${taka(price)}${form.isNegotiable ? ", দরদাম চলবে" : ""}` : ""],
        ["অবস্থা", isDigital ? "" : conditionLabel(form.condition)],
        ["কপি", isDigital ? "" : `${bnNumber(quantity)}টা`],
        ["বিবরণ", form.description.trim()],
        ["ফাইল", isDigital ? form.digitalFile?.originalName ?? (form.digitalFile ? "আপলোড হয়েছে" : link) : ""],
        ["ঠিকানা", isDigital ? "" : `${form.village.trim()}, ${areaLabel}`],
        ["বই দেবে", isDigital ? "" : [form.allowShipping && "তুমি কুরিয়ারে পাঠাবে", form.allowPickup && "ক্রেতা এসে নিয়ে যাবে"].filter(Boolean).join(" বা ")],
        ["ফোন নম্বর", form.isContactHidden ? "ক্রেতা দেখবে না" : "ক্রেতা দেখতে পাবে"],
      ],
    },
  ];

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-3xl font-bold text-stone-900">বই বিক্রি করো</h1>
      <p className="mt-2 text-base text-stone-600">পোস্ট করতে টাকা লাগে না।</p>

      {wanted?.open && (
        <div className="mt-5 rounded-2xl border border-stone-300 bg-white p-4 sm:p-5">
          <p className="break-words text-base font-semibold text-stone-900">“{wanted.title}” {bnNumber(wanted.people)} জনের লাগবে</p>
          <p className="mt-1 text-base text-stone-700">{taka(wanted.maxPrice)} পর্যন্ত দিতে চায়, {districtBn(wanted.area.district)} থেকে। পোস্ট করলেই তাদের জানাব।</p>
          {form.title.trim() !== wanted.title && (
            <button type="button" onClick={() => set({ title: wanted.title })} className={plainButton}>এই নামটা বসাও</button>
          )}
        </div>
      )}

      <ol className="mt-6 grid grid-cols-3 gap-2" aria-label="ধাপ">
        {STEPS.map((name, i) => (
          <li key={name} className="min-w-0">
            <button
              type="button"
              onClick={() => (i === step ? undefined : canOpen(i) ? goTo(i) : showProblems())}
              aria-current={i === step ? "step" : undefined}
              className={`flex h-full min-h-14 w-full flex-col items-start justify-start rounded-sm border-t-4 pt-2 text-left text-base leading-snug transition-colors ${focus} ${
                i === step ? "border-amber-400 font-bold text-stone-900" : i < step ? "border-stone-900 text-stone-900" : "border-stone-300 text-stone-600"
              }`}
            >
              {bnNumber(i + 1)}. {name}
            </button>
          </li>
        ))}
      </ol>

      <form onSubmit={submit} noValidate className="mt-6 space-y-8 rounded-2xl border border-stone-200 bg-white p-4 sm:p-7">
        <h2 ref={top} tabIndex={-1} className={`${heading} focus:outline-none`}>{STEPS[step]}</h2>

        {step === 0 && (
          <>
            <fieldset>
              <legend className={labelClass}>কী বেচবে?</legend>
              <div className="flex flex-wrap gap-2">
                {([["Physical", "ছাপা বই বা নোট"], ["Digital", "PDF বা ডিজিটাল ফাইল"]] as const).map(([value, name]) => (
                  <button key={value} type="button" aria-pressed={form.productType === value} onClick={() => set({ productType: value })} className={chip(form.productType === value)}>
                    {name}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="min-w-0">
              <legend className={labelClass}>{isDigital ? "কভার আর ভেতরের পাতার ছবি" : "বইয়ের ছবি"}</legend>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {form.images.map((url, i) => (
                  <div key={url} className="min-w-0">
                    <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-stone-100">
                      <img src={url} alt={`${bnNumber(i + 1)} নম্বর ছবি`} className="h-full w-full object-contain" />
                      <button
                        type="button"
                        onClick={() => removePhoto(url)}
                        aria-label={`${bnNumber(i + 1)} নম্বর ছবি বাদ দাও`}
                        className={`scheme-fixed absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-full bg-stone-950 text-white ${focus}`}
                      >
                        <X size={20} aria-hidden="true" />
                      </button>
                    </div>
                    {i === 0 ? (
                      <p className="flex min-h-11 items-center text-base font-semibold text-stone-900">কভার</p>
                    ) : (
                      <button type="button" onClick={() => makeCover(url)} className={plainButton}>কভার বানাও</button>
                    )}
                  </div>
                ))}
                {uploading > 0 && (
                  <div role="status" className="flex aspect-[4/5] flex-col items-center justify-center gap-2 rounded-xl bg-stone-100 text-base text-stone-700">
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    আপলোড হচ্ছে
                  </div>
                )}
                {uploading === 0 && form.images.length < MAX_PHOTOS && (
                  <label
                    className={`flex aspect-[4/5] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-3 text-center text-base font-semibold text-stone-900 transition-colors hover:border-stone-900 focus-within:ring-2 focus-within:ring-amber-500 ${
                      error("images") ? "border-red-500" : "border-stone-300"
                    }`}
                  >
                    <ImagePlus aria-hidden="true" />
                    {form.images.length ? "আরও ছবি দাও" : "ছবি দাও"}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="sr-only"
                      {...invalid("images", "sell-images")}
                      onChange={(e) => {
                        const files = [...(e.target.files ?? [])];
                        e.target.value = ""; // lets the same photo be picked again
                        if (files.length) addPhotos(files);
                      }}
                    />
                  </label>
                )}
              </div>
              <Problem id="sell-images-problem" text={error("images")} />
              <Hint>
                {isDigital ? "" : "সামনে, পেছনে আর ভেতরের একটা পাতা। "}সবচেয়ে বেশি {bnNumber(MAX_PHOTOS)}টা।
              </Hint>
            </fieldset>

            <Field id="sell-title" label="বইয়ের নাম" error={error("title")}>
              <input id="sell-title" value={form.title} onChange={(e) => set({ title: e.target.value })} maxLength={200} placeholder="যেমন: উচ্চ মাধ্যমিক পদার্থবিজ্ঞান ১ম পত্র" className={box("title")} {...invalid("title", "sell-title")} />
            </Field>
            <div className="grid gap-8 sm:grid-cols-2 sm:gap-5">
              <Field id="sell-author" label="লেখক" optional>
                <input id="sell-author" value={form.author} onChange={(e) => set({ author: e.target.value })} maxLength={150} className={inputClass} />
              </Field>
              <Field id="sell-category" label="কোন ধরনের বই" error={error("category")}>
                <select id="sell-category" value={form.category} onChange={(e) => set({ category: e.target.value })} className={box("category")} {...invalid("category", "sell-category")}>
                  <option value="">একটা দাও</option>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{categoryLabel(c)}</option>)}
                </select>
              </Field>
            </div>

            {COURSE_CATEGORIES.includes(form.category) && (
              <section aria-label="কোন কোর্সের" className="border-t border-stone-200 pt-6">
                <h3 className="mb-4 text-lg font-bold text-stone-900">
                  কোন কোর্সের? <span className="text-base font-normal text-stone-600">(না দিলেও চলবে)</span>
                </h3>
                <CoursePicker value={form.academic} onChange={(academic) => set({ academic })} />
              </section>
            )}

            <details className="border-t border-stone-200 pt-2">
              <summary className={`flex min-h-12 cursor-pointer items-center text-base font-semibold text-stone-900 underline decoration-amber-500 decoration-2 underline-offset-4 ${focus}`}>
                প্রকাশনী, সংস্করণ, সাল এসব দিতে চাইলে
              </summary>
              <div className="grid gap-5 pb-2 pt-4 sm:grid-cols-2">
                <Field id="sell-publisher" label="প্রকাশনী">
                  <input id="sell-publisher" value={form.publisher} onChange={(e) => set({ publisher: e.target.value })} className={inputClass} />
                </Field>
                <Field id="sell-edition" label="সংস্করণ">
                  <input id="sell-edition" value={form.edition} onChange={(e) => set({ edition: e.target.value })} placeholder="যেমন: ৩য়" className={inputClass} />
                </Field>
                <Field id="sell-year" label="কোন সালের">
                  <select id="sell-year" value={form.publicationYear} onChange={(e) => set({ publicationYear: e.target.value })} className={inputClass}>
                    <option value="">জানি না</option>
                    {Array.from({ length: 50 }, (_, i) => year - i).map((y) => <option key={y} value={y}>{bnNumber(y)}</option>)}
                  </select>
                </Field>
                <Field id="sell-language" label="ভাষা">
                  <select id="sell-language" value={form.language} onChange={(e) => set({ language: e.target.value })} className={inputClass}>
                    <option value="">একটা দাও</option>
                    {LANGUAGES.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                  </select>
                </Field>
                <Field id="sell-isbn" label="ISBN" hint="বইয়ের পেছনে বারকোডের কাছে থাকে।">
                  <input id="sell-isbn" value={form.isbn} onChange={(e) => set({ isbn: e.target.value })} className={inputClass} />
                </Field>
              </div>
            </details>
          </>
        )}

        {step === 1 && (
          <>
            {isDigital ? (
              <section aria-label="ফাইল">
                <h3 className={labelClass}>ফাইল</h3>
                <DigitalFileInput value={form.digitalFile} onChange={(digitalFile) => set({ digitalFile })} error={error("file")} />
                {!form.digitalFile && (
                  <details className="mt-3" open={!!form.downloadUrl || undefined}>
                    <summary className={`flex min-h-12 cursor-pointer items-center text-base font-semibold text-stone-900 underline decoration-amber-500 decoration-2 underline-offset-4 ${focus}`}>
                      ফাইল ১০ এমবির বেশি? লিংক দাও
                    </summary>
                    <div className="grid gap-5 pt-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                      <Field id="sell-link" label="Google Drive লিংক" error={error("downloadUrl")} hint="Drive-এ “Anyone with the link” চালু রেখো। টাকা মেলানোর পর শুধু ক্রেতা লিংকটা পাবে।">
                        <input id="sell-link" type="url" value={form.downloadUrl} onChange={(e) => set({ downloadUrl: e.target.value })} placeholder="https://drive.google.com/..." className={box("downloadUrl")} {...invalid("downloadUrl", "sell-link")} />
                      </Field>
                      <Field id="sell-filetype" label="ফাইলের ধরন" error={error("fileType")}>
                        <select id="sell-filetype" value={form.fileType} onChange={(e) => set({ fileType: e.target.value })} className={box("fileType")} {...invalid("fileType", "sell-filetype")}>
                          <option value="">একটা দাও</option>
                          {LINK_FORMATS.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                        </select>
                      </Field>
                    </div>
                  </details>
                )}
              </section>
            ) : (
              <fieldset>
                <legend className={labelClass}>বইটা কেমন আছে?</legend>
                <div className="flex flex-wrap gap-2">
                  {CONDITIONS.map((c) => (
                    <button key={c.value} type="button" aria-pressed={form.condition === c.value} onClick={() => set({ condition: c.value })} className={chip(form.condition === c.value)}>
                      {conditionLabel(c.value)}
                    </button>
                  ))}
                </div>
                <Problem text={error("condition")} />
                {form.condition && <Hint>{CONDITIONS.find((c) => c.value === form.condition)?.hint}।</Hint>}
              </fieldset>
            )}

            <div>
              <Field id="sell-description" label={isDigital ? "ভেতরে কী কী আছে?" : "বই নিয়ে দুই লাইন লেখো"} error={error("description")}>
                <textarea
                  id="sell-description"
                  rows={4}
                  value={form.description}
                  onChange={(e) => set({ description: e.target.value })}
                  maxLength={3000}
                  placeholder={isDigital ? "যেমন: ১ম থেকে ৫ম চ্যাপ্টারের নোট, শেষে সাজেশন আছে" : "যেমন: এক বছর পড়েছি, ভেতরে পেনসিলের দাগ আছে"}
                  className={`${box("description")} !h-auto py-3`}
                  {...invalid("description", "sell-description")}
                />
              </Field>
              {!isDigital && (
                <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="এক চাপে লেখো">
                  {QUICK_LINES.filter((line) => !form.description.includes(line)).map((line) => (
                    <button key={line} type="button" onClick={() => set({ description: `${form.description.trim()} ${line}`.trim() })} className={chip(false)}>
                      {line.replace("।", "")}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid gap-8 border-t border-stone-200 pt-6 sm:grid-cols-2 sm:gap-5">
              <Field id="sell-price" label="কত টাকায় বেচবে?" error={error("price")}>
                <input id="sell-price" inputMode="decimal" value={form.price} onChange={(e) => set({ price: e.target.value })} placeholder="যেমন: ২৫০" className={box("price")} {...invalid("price", "sell-price")} />
              </Field>
              {!isDigital && (
                <Field id="sell-new-price" label="নতুন কিনলে কত?" optional error={error("newPrice")}>
                  <input id="sell-new-price" inputMode="decimal" value={form.newPrice} onChange={(e) => set({ newPrice: e.target.value })} placeholder="যেমন: ৪৫০" className={box("newPrice")} {...invalid("newPrice", "sell-new-price")} />
                </Field>
              )}
              {!isDigital && (
                <Field id="sell-quantity" label="কয় কপি আছে?" error={error("quantity")}>
                  <input id="sell-quantity" inputMode="numeric" value={form.quantity} onChange={(e) => set({ quantity: e.target.value })} className={box("quantity")} {...invalid("quantity", "sell-quantity")} />
                </Field>
              )}
              <div className="sm:self-end">
                <Tick checked={form.isNegotiable} onChange={(isNegotiable) => set({ isNegotiable })} title="দরদাম চলবে" />
              </div>
            </div>

            {!isDigital && (
              <div className="space-y-6 border-t border-stone-200 pt-6">
                <div>
                  <h3 className="mb-4 text-lg font-bold text-stone-900">বইটা কোথায় আছে?</h3>
                  <AreaSelects id="sell-area" value={area} onChange={(next) => set({ area: next })} upazilaOptional={false} error={!!error("area")} />
                  <Problem text={error("area")} />
                </div>
                <Field id="sell-village" label="এলাকা, রাস্তা বা গ্রাম" error={error("village")} hint="ক্রেতা এটা দেখবে না, শুধু জেলা আর উপজেলা দেখবে।">
                  <input id="sell-village" value={form.village} onChange={(e) => set({ village: e.target.value })} maxLength={200} autoComplete="street-address" className={box("village")} {...invalid("village", "sell-village")} />
                </Field>
                <fieldset>
                  <legend className={labelClass}>বই কীভাবে দেবে?</legend>
                  <Tick checked={form.allowShipping} onChange={(allowShipping) => set({ allowShipping })} title="কুরিয়ারে" hint="বিক্রি হলে তুমি নিজে প্যাক করে কুরিয়ারে দেবে। ক্রেতার ঠিকানা আমরা জানাব।" />
                  <Tick checked={form.allowPickup} onChange={(allowPickup) => set({ allowPickup })} title="হাতে হাতে" hint="ক্রেতা এসে নিয়ে যাবে" />
                  <Problem text={error("delivery")} />
                </fieldset>
              </div>
            )}

            <div className="border-t border-stone-200 pt-4">
              <Tick checked={form.isContactHidden} onChange={(isContactHidden) => set({ isContactHidden })} title="আমার ফোন নম্বর দেখিও না" hint="টিক না দিলে বইয়ের পেজে নম্বরটা সবাই দেখবে।" />
            </div>
          </>
        )}

        {step === 2 && (
          <div className="grid gap-8 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]">
            <div className="max-w-[13rem]">
              <BookCover image={form.images[0]} title={form.title} sizes="208px" />
              <p className="mt-3 break-words text-base font-semibold leading-snug text-stone-900">{form.title}</p>
              <p className="mt-1 font-display text-xl font-bold text-stone-900">
                {taka(price)}
                {!isDigital && newPrice > price && <s className="ml-2 text-base font-normal text-stone-600">{taka(newPrice)}</s>}
              </p>
              <p className="mt-1 text-base text-stone-600">{isDigital ? "PDF / ডিজিটাল" : `${conditionLabel(form.condition)}, ${areaLabel}`}</p>
            </div>
            <div className="min-w-0 space-y-6">
              {summary.map((part) => (
                <section key={part.step} aria-label={part.title}>
                  <div className="flex items-center justify-between gap-3 border-b border-stone-200">
                    <h3 className="text-lg font-bold text-stone-900">{part.title}</h3>
                    <button type="button" onClick={() => goTo(part.step)} aria-label={`${part.title} বদলাও`} className={plainButton}>বদলাও</button>
                  </div>
                  <dl className="mt-2">
                    {part.rows.filter(([, value]) => value).map(([name, value]) => (
                      <div key={name} className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3 py-1.5 text-base">
                        <dt className="text-stone-600">{name}</dt>
                        <dd className="whitespace-pre-line break-words text-stone-900">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-6">
          {step > 0 ? (
            <button type="button" onClick={() => goTo(step - 1)} disabled={posting} className={secondary}>আগের ধাপ</button>
          ) : (
            <button type="button" onClick={startOver} className={plainButton}>সব মুছে ফেলো</button>
          )}
          <button type="submit" disabled={posting || uploading > 0} className={primary}>
            {posting && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
            {step < 2 ? "পরের ধাপ" : posting ? "পোস্ট হচ্ছে" : "পোস্ট করো"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ListProduct;
