import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import {
  ContentKind,
  Suggestion,
  useGetSuggestionFiltersQuery,
  useGetSuggestionsQuery,
  useHasQuestions,
} from "../../redux/features/content/contentApi";
import Pagination from "../../utils/Pagination";
import { staticMeta, usePageMeta } from "../../utils/usePageMeta";
import { bnNumber, examLevelLabel } from "../../i18n/labels";
import WhatsAppButton from "../../components/WhatsAppButton";
import { backLink, chip, chipRow, container, inputClass, pageTitle, textLink } from "../../components/ui/page";
import { primary, secondary } from "../jobs/JobCard";
import QuestionHub from "./QuestionHub";

// The same list serves two kinds of exam material: suggestions (/suggestions)
// and past question papers (/questions).

export const KIND_TEXT: Record<
  ContentKind,
  {
    path: string;
    title: string;
    intro: string;
    searchPlaceholder: string;
    noun: string;
    empty: string;
    request: string;
  }
> = {
  suggestion: {
    path: "/suggestions",
    title: "সাজেশন",
    intro: "পরীক্ষার আগে কী পড়বে? সাবজেক্ট খুঁজে নাও। সব ফ্রি।",
    searchPlaceholder: "সাবজেক্ট বা কোর্স কোড লেখো",
    noun: "সাজেশন",
    empty: "সাজেশন দিলেই এখানে পাবে।",
    request: "আসসালামু আলাইকুম, আমার এই বিষয়ের সাজেশন দরকার: ",
  },
  question: {
    path: "/questions",
    title: "আগের বছরের প্রশ্ন",
    intro: "বোর্ড, ভার্সিটি, অ্যাডমিশন আর চাকরির পরীক্ষার আগের প্রশ্ন। সব ফ্রি।",
    searchPlaceholder: "সাবজেক্ট, বোর্ড বা সাল লেখো",
    noun: "প্রশ্ন",
    empty: "প্রশ্ন দিলেই এখানে পাবে।",
    request: "আসসালামু আলাইকুম, আমার এই পরীক্ষার বিগত সালের প্রশ্ন দরকার: ",
  },
};

// "BBA, হিসাববিজ্ঞান, ৪র্থ বর্ষ" from whatever fields are filled in.
export const suggestionContext = (item: Suggestion) =>
  [item.institution, item.program, item.department, item.academicYear].filter(Boolean).join(", ");

export const SuggestionCard = ({ item }: { item: Suggestion }) => {
  const pdfs = item.attachments.filter((a) => a.kind === "pdf").length;
  const images = item.attachments.filter((a) => a.kind === "image").length;
  const isQuestion = item.kind === "question";
  const facts = [
    suggestionContext(item) || examLevelLabel(item.level),
    item.subjectCode && `কোড ${item.subjectCode}`,
    item.examYear && `${isQuestion ? "সাল" : "পরীক্ষা"} ${bnNumber(item.examYear)}`,
    pdfs > 0 && `${bnNumber(pdfs)}টা PDF`,
    images > 0 && `${bnNumber(images)}টা ছবি`,
  ].filter(Boolean);

  return (
    <article className="group relative flex min-w-0 flex-col rounded-2xl border border-stone-200 bg-white p-5 transition-colors focus-within:border-stone-900 hover:border-stone-500">
      <h2 className="break-words text-lg font-bold leading-snug text-stone-900">
        <Link to={`${isQuestion ? "/questions" : "/suggestions"}/${item.slug}`} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none group-hover:underline">
          {item.title}
        </Link>
      </h2>
      {item.summary && <p className="mt-1.5 line-clamp-3 text-base leading-relaxed text-stone-600">{item.summary}</p>}
      <p className="mt-auto flex flex-wrap gap-x-3 pt-3 text-base font-semibold text-stone-900">
        {facts.map((f) => (
          <span key={String(f)}>{f}</span>
        ))}
      </p>
    </article>
  );
};

const SuggestionList = ({ kind = "suggestion" }: { kind?: ContentKind }) => {
  const text = KIND_TEXT[kind];
  const [params, setParams] = useSearchParams();
  const get = (key: string) => params.get(key) ?? "";
  const search = get("search");
  const page = Math.max(1, Number(get("page")) || 1);
  const [searchInput, setSearchInput] = useState(search);
  useEffect(() => setSearchInput(search), [search]);

  usePageMeta(...staticMeta(kind === "question" ? "/questions" : "/suggestions"));

  const hasQuestions = useHasQuestions();
  const { data: filtersData } = useGetSuggestionFiltersQuery(kind);
  const { data, isLoading, isFetching, isError, refetch } = useGetSuggestionsQuery({
    kind,
    page,
    limit: 12,
    search,
    level: get("level"),
    department: get("department"),
    subject: get("subject"),
    institution: get("institution"),
    examYear: get("examYear"),
    academicYear: get("year") || undefined,
    hasFiles: get("files") === "1" ? "true" : undefined,
    sort: get("sort"),
  });

  const update = (changes: Record<string, string | null>, keepPage = false) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!keepPage) next.delete("page");
    setParams(next, { replace: !keepPage });
  };

  useEffect(() => {
    const term = searchInput.trim();
    if (term === search) return;
    const id = setTimeout(() => update({ search: term || null }), 400);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const filters = filtersData?.data;
  const items = data?.data.data ?? [];
  const meta = data?.data.meta;
  const hasFilters = ["search", "level", "department", "subject", "year", "files", "institution", "examYear"].some((k) =>
    params.get(k)
  );
  // The question bank opens on a category overview; any search or filter
  // (or "all=1") switches to the list.
  const showHub = kind === "question" && !hasFilters && !params.get("all") && !params.get("sort");

  // Questions are found by board/university and year; suggestions by
  // department and academic year.
  const selects =
    kind === "question"
      ? [
          { key: "institution", label: "সব বোর্ড/বিশ্ববিদ্যালয়", options: filters?.institutions },
          { key: "subject", label: "সব বিষয়", options: filters?.subjects },
          { key: "examYear", label: "সব সাল", options: filters?.examYears },
        ]
      : [
          { key: "department", label: "সব ডিপার্টমেন্ট", options: filters?.departments },
          { key: "subject", label: "সব সাবজেক্ট", options: filters?.subjects },
          { key: "year", label: "সব বর্ষ", options: filters?.academicYears },
        ];

  return (
    <div className="min-h-screen bg-stone-50 font-sans">
      <div className={`${container} pb-20 pt-8 sm:pt-12`}>
        <header className="mb-5">
          <h1 className={pageTitle}>{text.title}</h1>
          <p className="mt-2 max-w-2xl text-lg leading-relaxed text-stone-600">{text.intro}</p>
          {kind === "question" ? (
            <Link to="/suggestions" className={textLink}>
              সাজেশন দেখো
            </Link>
          ) : (
            hasQuestions && (
              <Link to="/questions" className={textLink}>
                আগের বছরের প্রশ্ন দেখো
              </Link>
            )
          )}
        </header>

        <div className="relative mb-3 max-w-2xl">
          <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-stone-600" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={text.searchPlaceholder}
            aria-label={`${text.noun} খুঁজো`}
            enterKeyHint="search"
            className={`${inputClass} pl-11`}
          />
        </div>

        {showHub ? (
          <QuestionHub />
        ) : (
        <>
        {kind === "question" && (
          <Link to="/questions" className={backLink}>
            সব ধরনের প্রশ্ন
          </Link>
        )}
        <nav aria-label="পরীক্ষার ধরন" className={`${chipRow} mb-3`}>
          <button type="button" onClick={() => update({ level: null })} aria-pressed={!get("level")} className={chip(!get("level"))}>
            সব
          </button>
          {(filters?.levels ?? []).map((level) => (
            <button
              key={level.name}
              type="button"
              onClick={() => update({ level: level.name })}
              aria-pressed={get("level") === level.name}
              className={chip(get("level") === level.name)}
            >
              {examLevelLabel(level.name)} ({bnNumber(level.count)})
            </button>
          ))}
        </nav>

        <div className="mb-6 grid grid-cols-2 gap-3 md:flex md:flex-wrap">
          {/* A choice of one is no choice: those boxes stay away. */}
          {selects.filter(({ key, options }) => (options?.length ?? 0) > 1 || get(key)).map(({ key, label, options }) => (
            <select
              key={key}
              value={get(key)}
              onChange={(e) => update({ [key]: e.target.value || null })}
              aria-label={label}
              className={`${inputClass} cursor-pointer md:w-56`}
            >
              <option value="">{label}</option>
              {(options ?? []).map((o) => (
                <option key={o.name} value={o.name}>
                  {o.name} ({bnNumber(o.count)})
                </option>
              ))}
            </select>
          ))}
          <select value={get("sort")} onChange={(e) => update({ sort: e.target.value || null })} aria-label="কোনটা আগে দেখাবে" className={`${inputClass} cursor-pointer md:w-56`}>
            <option value="">নতুন আগে</option>
            <option value="popular">সবচেয়ে বেশি দেখা</option>
          </select>
          <label className="col-span-2 flex h-12 cursor-pointer items-center gap-2.5 rounded-xl px-1 text-base text-stone-800 md:px-3">
            <input
              type="checkbox"
              checked={get("files") === "1"}
              onChange={(e) => update({ files: e.target.checked ? "1" : null })}
              className="h-5 w-5 rounded border-stone-400 accent-amber-500 focus:ring-amber-400"
            />
            শুধু PDF বা ছবি আছে এমন
          </label>
        </div>

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-48 rounded-2xl bg-stone-200" />
            ))}
          </div>
        ) : isError ? (
          <div>
            <p className="mb-4 text-lg text-stone-700">লোড হলো না। নেট ঠিক আছে তো?</p>
            <button type="button" onClick={() => refetch()} className={`${primary} px-5`}>
              আবার চেষ্টা করো
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-stone-200 bg-white px-6 py-12 text-center">
            <p className="font-display text-2xl font-bold text-stone-900">
              {hasFilters ? search ? `“${search}”-এর ${text.noun} এখনো নেই` : `এমন কোনো ${text.noun} এখনো নেই` : `এখনো কোনো ${text.noun} নেই`}
            </p>
            <p className="mt-1 text-base text-stone-600">{hasFilters ? "কোনটা লাগবে WhatsApp-এ বলো, আমরা দেওয়ার চেষ্টা করব।" : text.empty}</p>
            <div className="mt-5 flex flex-col items-center justify-center gap-2 sm:flex-row">
              {hasFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setParams(new URLSearchParams(), { replace: true });
                  }}
                  className={`${secondary} min-h-12 px-5`}
                >
                  সব দেখাও
                </button>
              )}
              <WhatsAppButton message={`${text.request}${search}`}>WhatsApp-এ চাও</WhatsAppButton>
            </div>
          </div>
        ) : (
          <>
            <p className="mb-3 text-base text-stone-600">
              {bnNumber(meta?.total ?? 0)}টা {text.noun}
            </p>
            <div className={`grid gap-4 transition-opacity duration-200 sm:grid-cols-2 lg:grid-cols-3 ${isFetching ? "opacity-60" : ""}`}>
              {items.map((item) => (
                <SuggestionCard key={item._id} item={{ ...item, kind: item.kind ?? kind }} />
              ))}
            </div>
            {meta && (
              <div className="mt-12">
                <Pagination
                  page={meta.page}
                  totalPages={meta.totalPages}
                  onPageChange={(next) => {
                    update({ page: String(next) }, true);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                />
              </div>
            )}
          </>
        )}
        </>
        )}
      </div>
    </div>
  );
};

export default SuggestionList;
