import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X } from 'lucide-react';
import ProductCard, { ProductCardSkeleton } from './ProductCard';
import Pagination from '../../utils/Pagination';
import { useGetProductsQuery, useGetShopFacetsQuery } from '../../redux/features/book/bookApi';
import { IProduct } from '../../types/interface';
import { staticMeta, usePageMeta } from "../../utils/usePageMeta";
import SearchBox from '../../components/search/SearchBox';
import NotifyMe from '../../components/search/NotifyMe';
import { useLogSearchMutation } from '../../redux/features/hub/hubApi';
import { bnNumber, categoryLabel, categoryTitle, conditionLabel, taka } from '../../i18n/labels';
import MyAreaBar from './MyAreaBar';
import { primary, secondary } from '../jobs/JobCard';
import { districtBn, divisionBn, upazilaBn, useMyArea } from '../../utils/area';

const PAGE_SIZE = 12;

const SORT_OPTIONS = [
  { value: 'newest', label: 'নতুন আগে', sortBy: 'createdAt', sortOrder: 'desc' },
  { value: 'price_asc', label: 'দাম: কম থেকে বেশি', sortBy: 'price', sortOrder: 'asc' },
  { value: 'price_desc', label: 'দাম: বেশি থেকে কম', sortBy: 'price', sortOrder: 'desc' },
  { value: 'popular', label: 'সবচেয়ে বেশি দেখা', sortBy: 'viewCount', sortOrder: 'desc' },
  { value: 'title', label: 'নাম অনুযায়ী (A-Z)', sortBy: 'title', sortOrder: 'asc' },
] as const;

// Offered once the shopper has said where they live, and then the default.
const NEAR_SORT = { value: 'near', label: 'কাছের বই আগে', sortBy: 'near', sortOrder: 'desc' } as const;

const TYPES = [
  { value: '', label: 'সব' },
  { value: 'Physical', label: 'ছাপা বই' },
  { value: 'Digital', label: 'PDF / ডিজিটাল' },
];

// Matches the conditions sellers can choose when listing.
const CONDITIONS = ['New', 'Like New', 'Used'];

// Shown when the live category counts have not loaded yet.
const FALLBACK_CATEGORIES = ['Academic', 'Fiction', 'Non-Fiction', 'Science', 'Technology', 'Religion', 'Children', 'Self-Help', 'Business', 'Other'];

const FILTER_KEYS = ['within', 'type', 'category', 'condition', 'min', 'max'] as const;

const chip = (active: boolean) =>
  `min-h-11 flex-shrink-0 whitespace-nowrap rounded-xl border px-3.5 text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stone-900 ${
    active ? 'border-amber-400 bg-amber-400 text-stone-900' : 'border-stone-300 bg-white text-stone-800 hover:border-stone-900'
  }`;

const fieldClass =
  'block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-500 transition-colors focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-200';

// A plain heading rather than fieldset/legend: legends ignore padding and
// sit on the divider line.
const FilterGroup = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="border-b border-stone-200 py-5 first:pt-0 last:border-0 last:pb-0">
    <h3 className="mb-3 text-base font-bold text-stone-900">{title}</h3>
    {children}
  </section>
);

const Shop = () => {
  const [params, setParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const gridTop = useRef<HTMLDivElement>(null);

  // Everything lives in the URL, so results can be shared, bookmarked and
  // survive the back button.
  const search = params.get('search') ?? '';
  const type = params.get('type') ?? '';
  const category = params.get('category') ?? '';
  const condition = params.get('condition') ?? '';
  const min = params.get('min') ?? '';
  const max = params.get('max') ?? '';
  const home = useMyArea();
  const withinParam = params.get('within') ?? '';
  // How far out to look. Means nothing until we know where the shopper is.
  const within =
    home && ['upazila', 'district', 'division'].includes(withinParam) && (withinParam !== 'upazila' || home.upazila)
      ? withinParam
      : '';
  const sortOptions = home ? [NEAR_SORT, ...SORT_OPTIONS] : SORT_OPTIONS;
  const defaultSort = home ? 'near' : 'newest';
  const sort = params.get('sort') ?? defaultSort;
  const page = Math.max(1, Number(params.get('page')) || 1);
  const activeSort = sortOptions.find((o) => o.value === sort) ?? sortOptions[0];

  usePageMeta(
    // "Academic Books" should not become "Academic Books books".
    ...(category
      ? ([
          `${categoryTitle(category)} কিনুন`,
          `কম দামে পুরনো ${categoryTitle(category)} কেনো, সারা বাংলাদেশের শিক্ষার্থী বিক্রেতাদের কাছ থেকে।`,
        ] as const)
      : staticMeta("/books"))
  );

  const [searchInput, setSearchInput] = useState(search);
  const [priceInput, setPriceInput] = useState({ min, max });
  useEffect(() => setSearchInput(search), [search]);
  useEffect(() => setPriceInput({ min, max }), [min, max]);

  const update = (changes: Record<string, string | null>, keepPage = false) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!keepPage) next.delete('page');
    setParams(next, { replace: !keepPage });
  };

  // Search as you type, after a short pause.
  useEffect(() => {
    const term = searchInput.trim();
    if (term === search) return;
    const id = setTimeout(() => update({ search: term || null }), 400);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const queryArgs = useMemo(
    () => ({
      page,
      limit: PAGE_SIZE,
      sortBy: activeSort.sortBy,
      sortOrder: activeSort.sortOrder,
      ...(search && { search }),
      ...(type && { productType: type }),
      ...(category && { category }),
      ...(condition && { condition }),
      ...(min && { minPrice: min }),
      ...(max && { maxPrice: max }),
      ...(home && { district: home.district }),
      ...(home?.upazila && { upazila: home.upazila }),
      ...(within && { within }),
    }),
    [page, activeSort, search, type, category, condition, min, max, home, within]
  );

  const { data, isLoading, isFetching, isError, refetch } = useGetProductsQuery(queryArgs);

  // Records each finished search once (after the shopper stops typing), so
  // the team can see what students look for and don't find.
  const [logSearch] = useLogSearchMutation();
  const logged = useRef(new Set<string>());
  useEffect(() => {
    const term = search.trim().toLowerCase();
    if (term.length < 2 || page !== 1 || isFetching || logged.current.has(term)) return;
    const id = setTimeout(() => {
      logged.current.add(term);
      logSearch(search).catch(() => undefined);
    }, 1500);
    return () => clearTimeout(id);
  }, [search, page, isFetching, logSearch]);
  const { data: facetsData } = useGetShopFacetsQuery(undefined);

  const products: IProduct[] = data?.data?.data ?? [];
  const meta = data?.data?.meta;
  const facets = facetsData?.data;
  const categories: { name: string; count?: number }[] =
    facets?.categories?.length ? facets.categories : FALLBACK_CATEGORIES.map((name) => ({ name }));

  const activeFilters = FILTER_KEYS.filter((key) => (key === 'within' ? within : params.get(key)));
  const hasAnyFilter = activeFilters.length > 0 || !!search;

  const clearAll = () => {
    setSearchInput('');
    update({ search: null, within: null, type: null, category: null, condition: null, min: null, max: null });
  };

  const goToPage = (next: number) => {
    update({ page: String(next) }, true);
    gridTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const applyPrice = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const lo = priceInput.min.trim();
    const hi = priceInput.max.trim();
    // Swap if entered the wrong way round.
    const swap = lo && hi && Number(lo) > Number(hi);
    update({ min: (swap ? hi : lo) || null, max: (swap ? lo : hi) || null });
  };

  // Close the phone filter sheet with Escape, and stop the page behind it
  // from scrolling.
  useEffect(() => {
    if (!filtersOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setFiltersOpen(false);
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [filtersOpen]);

  // The places a shopper can narrow to, nearest first, with live counts.
  const scopes = home
    ? [
        ...(home.upazila ? [{ value: 'upazila', name: upazilaBn(home), label: `${upazilaBn(home)}`, count: meta?.scopes?.upazila }] : []),
        { value: 'district', name: districtBn(home.district), label: `${districtBn(home.district)} জেলা`, count: meta?.scopes?.district },
        { value: 'division', name: `${divisionBn(home.division)} বিভাগ`, label: `${divisionBn(home.division)} বিভাগ`, count: meta?.scopes?.division },
        { value: '', name: 'সারা বাংলাদেশ', label: 'সারা বাংলাদেশ', count: meta?.scopes?.all },
      ]
    : [];
  const activeScope = scopes.find((scope) => scope.value === within);
  const elsewhere = within ? (meta?.scopes?.all ?? 0) : 0;

  const chipLabel: Record<string, string> = {
    within: activeScope?.label ?? '',
    type: type === 'Digital' ? 'PDF / ডিজিটাল' : 'ছাপা বই',
    category: categoryLabel(category),
    condition: conditionLabel(condition),
    min: `${taka(Number(min))} থেকে`,
    max: `${taka(Number(max))} পর্যন্ত`,
  };

  const filters = (
    <div>
      {home && (
        <FilterGroup title="কোথাকার বই">
          <div className="flex flex-wrap gap-2">
            {scopes.map((scope) => (
              <button
                key={scope.value || 'all'}
                type="button"
                aria-pressed={within === scope.value}
                onClick={() => update({ within: scope.value || null })}
                className={chip(within === scope.value)}
              >
                {scope.label}
                {scope.count !== undefined && scope.count !== null && ` (${bnNumber(scope.count)})`}
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-stone-600">PDF যেকোনো জায়গা থেকেই নিতে পারবে।</p>
        </FilterGroup>
      )}

      <FilterGroup title="ধরন">
        <div className="flex flex-wrap gap-2">
          {TYPES.map((option) => (
            <button
              key={option.label}
              type="button"
              aria-pressed={type === option.value}
              onClick={() => update({ type: option.value || null, ...(option.value === 'Digital' && { condition: null }) })}
              className={chip(type === option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </FilterGroup>

      <FilterGroup title="ক্যাটাগরি">
        <ul className="space-y-0.5">
          {[{ name: '' }, ...categories].map((item) => {
            const active = category === item.name;
            return (
              <li key={item.name || 'all'}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => update({ category: item.name || null })}
                  className={`flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left text-base transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    active ? 'bg-amber-400 font-semibold text-stone-900' : 'text-stone-800 hover:bg-stone-200'
                  }`}
                >
                  {item.name ? categoryLabel(item.name) : 'সব ক্যাটাগরি'}
                  {'count' in item && item.count !== undefined && (
                    <span className={`text-sm ${active ? 'text-stone-900' : 'text-stone-600'}`}>{bnNumber(item.count)}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </FilterGroup>

      {type !== 'Digital' && (
        <FilterGroup title="বইয়ের অবস্থা">
          <div className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={!condition} onClick={() => update({ condition: null })} className={chip(!condition)}>
              যেকোনো
            </button>
            {CONDITIONS.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={condition === value}
                onClick={() => update({ condition: value })}
                className={chip(condition === value)}
              >
                {conditionLabel(value)}
              </button>
            ))}
          </div>
        </FilterGroup>
      )}

      <FilterGroup title="দাম (৳)">
        <form onSubmit={applyPrice} className="space-y-3">
          <div className="flex items-center gap-2">
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={priceInput.min}
              onChange={(e) => setPriceInput((p) => ({ ...p, min: e.target.value }))}
              placeholder={facets ? bnNumber(facets.minPrice) : 'সর্বনিম্ন'}
              aria-label="সর্বনিম্ন দাম"
              className={fieldClass}
            />
            <span className="text-stone-400" aria-hidden="true">–</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={priceInput.max}
              onChange={(e) => setPriceInput((p) => ({ ...p, max: e.target.value }))}
              placeholder={facets ? bnNumber(facets.maxPrice) : 'সর্বোচ্চ'}
              aria-label="সর্বোচ্চ দাম"
              className={fieldClass}
            />
          </div>
          <button
            type="submit"
            className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-4 text-base font-semibold text-stone-900 transition-colors hover:border-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            এই দামে দেখাও
          </button>
        </form>
      </FilterGroup>
    </div>
  );

  const from = meta ? (meta.page - 1) * meta.limit + 1 : 0;
  const to = meta ? Math.min(meta.page * meta.limit, meta.total) : 0;

  return (
    <div className="min-h-screen bg-stone-50 font-sans">
      <div className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:pt-12">
        <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h1 className="break-words font-display text-4xl font-extrabold leading-tight text-stone-900 sm:text-5xl">
              {search ? <>“{search}”</> : category ? categoryTitle(category) : 'কোন বই লাগবে?'}
            </h1>
            <p className="mt-1 text-lg text-stone-600" aria-live="polite">
              {isLoading ? 'লোড হচ্ছে…' : isError ? '' : `${bnNumber(meta?.total ?? 0)}টা বই আছে`}
            </p>
          </div>
          <Link to="/user/add-product" className={`${secondary} hidden px-5 sm:inline-flex`}>
            নিজের বই বেচো
          </Link>
        </header>

        <div className="mb-3 flex flex-col gap-3 sm:flex-row">
          <div className="min-w-0 flex-1">
            <SearchBox
              id="shop-search"
              value={searchInput}
              onValueChange={setSearchInput}
              onSearch={(term) => update({ search: term || null })}
              placeholder="বই, লেখক বা বিষয়ের নাম লেখো"
            />
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setFiltersOpen(true)}
              className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 text-base font-semibold text-stone-900 transition-colors hover:border-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 lg:hidden"
            >
              <SlidersHorizontal size={18} aria-hidden="true" />
              ফিল্টার
              {activeFilters.length > 0 && <span>({bnNumber(activeFilters.length)})</span>}
            </button>
            <label className="flex-1 sm:w-56 sm:flex-none">
              <span className="sr-only">কোনটা আগে দেখাবে</span>
              <select
                value={activeSort.value}
                onChange={(e) => update({ sort: e.target.value === defaultSort ? null : e.target.value })}
                className={`${fieldClass} h-12 cursor-pointer`}
              >
                {sortOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Phones and tablets: categories one tap away, not inside the filter sheet. */}
        <div role="group" aria-label="ক্যাটাগরি" className="-mx-4 mb-2 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:hidden">
          {[{ name: '' }, ...categories].map((item) => (
            <button key={item.name || 'all'} type="button" aria-pressed={category === item.name} onClick={() => update({ category: item.name || null })} className={chip(category === item.name)}>
              {item.name ? categoryLabel(item.name) : 'সব'}
            </button>
          ))}
        </div>

        <MyAreaBar hint="কাছের বই নিলে ডেলিভারি খরচ কম।" />

        <div className="flex gap-10">
          {/* Desktop filters */}
          <aside className="hidden w-60 flex-shrink-0 lg:block" aria-label="ফিল্টার">
            <div className="pr-1">
              <div className="mb-3 flex min-h-11 items-center justify-between">
                <h2 className="font-display text-2xl font-bold text-stone-900">ফিল্টার</h2>
                {hasAnyFilter && (
                  <button type="button" onClick={clearAll} className="min-h-11 rounded text-base font-semibold text-stone-900 underline decoration-amber-500 decoration-2 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500">
                    সব মুছে ফেলো
                  </button>
                )}
              </div>
              {filters}
            </div>
          </aside>

          <section className="min-w-0 flex-1" aria-label="ফলাফল">
            <div ref={gridTop} className="scroll-mt-24" />

            {/* Active filters */}
            {activeFilters.length > 0 && (
              <div className="mb-5 flex flex-wrap items-center gap-2">
                {activeFilters.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => update({ [key]: null })}
                    className="inline-flex items-center min-h-11 gap-1.5 rounded-xl border border-stone-300 bg-white pl-3.5 pr-2.5 text-base font-medium text-stone-900 transition-colors hover:border-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                    aria-label={`${chipLabel[key]} ফিল্টার সরাও`}
                  >
                    {chipLabel[key]}
                    <X size={16} aria-hidden="true" />
                  </button>
                ))}
                <button type="button" onClick={clearAll} className="min-h-11 rounded px-2 text-base font-semibold text-stone-700 hover:text-stone-900 hover:underline">
                  সব মুছে ফেলো
                </button>
              </div>
            )}

            {isLoading ? (
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 xl:grid-cols-4">
                {Array.from({ length: PAGE_SIZE }).map((_, i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </div>
            ) : isError ? (
              <div className="rounded-2xl border border-stone-200 bg-white px-6 py-16 text-center">
                <p className="mb-4 text-base text-stone-600">বইগুলো লোড হলো না। নেট ঠিক আছে তো?</p>
                <button
                  type="button"
                  onClick={() => refetch()}
                  className={`${primary} px-5`}
                >
                  আবার চেষ্টা করো
                </button>
              </div>
            ) : products.length === 0 ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-stone-200 bg-white px-6 py-12 text-center">
                  <p className="font-display text-2xl font-bold text-stone-900">
                    {elsewhere > 0 ? `${activeScope?.name}: এখানে এখন কেউ বেচছে না` : 'এমন বই এখন নেই'}
                  </p>
                  <p className="mx-auto mt-1 max-w-sm text-base leading-relaxed text-stone-600">
                    {elsewhere > 0
                      ? `অন্য জায়গায় ${bnNumber(elsewhere)}টা আছে। ডেলিভারি খরচ আর সময় একটু বেশি লাগবে।`
                      : search
                      ? activeFilters.length
                        ? `এই ফিল্টারে “${search}” নেই। ফিল্টার কমিয়ে দেখো।`
                        : `“${search}” এখন কেউ বেচছে না। বানানটা একবার দেখো, বা শুধু বিষয়ের নাম লিখে খুঁজো।`
                      : 'একটা-দুটো ফিল্টার সরিয়ে দেখো।'}
                  </p>
                  {elsewhere > 0 ? (
                    <button
                      type="button"
                      onClick={() => update({ within: null })}
                      className={`${primary} mt-5 px-5`}
                    >
                      সারা বাংলাদেশে দেখো
                    </button>
                  ) : hasAnyFilter && (
                    <button
                      type="button"
                      onClick={clearAll}
                      className={`${primary} mt-5 px-5`}
                    >
                      সব বই দেখাও
                    </button>
                  )}
                </div>
                {search && !activeFilters.length && (
                  <>
                    <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
                      <p className="font-display text-xl font-bold text-stone-900">বইটা সবার কাছে চাও</p>
                      <p className="mt-1 text-base leading-relaxed text-stone-600">
                        কত টাকা দেবে লিখে পোস্ট দাও। যার কাছে বইটা আছে, সে দেখে বেচতে দেবে।
                      </p>
                      <Link to={`/book-requests/new?title=${encodeURIComponent(search)}`} className={`${primary} mt-4 px-5`}>
                        বই চাই
                      </Link>
                    </div>
                    <NotifyMe query={search} />
                  </>
                )}
              </div>
            ) : (
              <>
                <div
                  className={`grid grid-cols-2 gap-x-4 gap-y-8 transition-opacity duration-200 sm:grid-cols-3 sm:gap-x-6 xl:grid-cols-4 ${
                    isFetching ? 'opacity-50' : 'opacity-100'
                  }`}
                  aria-busy={isFetching}
                >
                  {products.map((product) => (
                    <ProductCard key={product._id} product={product} />
                  ))}
                </div>

                {meta && (
                  <div className="mt-12 space-y-4">
                    <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={goToPage} />
                    <p className="text-center text-base text-stone-600">
                      {bnNumber(meta.total)}টার মধ্যে {bnNumber(from)} থেকে {bnNumber(to)} দেখছ
                    </p>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </div>

      {/* Phone / tablet filter sheet */}
      {filtersOpen && (
        <div className="fixed inset-0 z-[100] lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setFiltersOpen(false)} aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="ফিল্টার"
            className="absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col rounded-t-3xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
              <h2 className="font-display text-lg font-bold text-stone-900">ফিল্টার</h2>
              <button
                type="button"
                onClick={() => setFiltersOpen(false)}
                aria-label="ফিল্টার বন্ধ করো"
                className="flex h-11 w-11 items-center justify-center rounded-lg text-stone-700 hover:bg-stone-100"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-5">{filters}</div>
            <div className="flex gap-3 border-t border-stone-100 px-5 py-4" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
              <button
                type="button"
                onClick={clearAll}
                className={`${secondary} flex-1`}
              >
                সব মুছে ফেলো
              </button>
              <button
                type="button"
                onClick={() => setFiltersOpen(false)}
                className={`${primary} flex-1`}
              >
                {isFetching ? 'আপডেট হচ্ছে…' : `${bnNumber(meta?.total ?? 0)}টা বই দেখো`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Shop;
