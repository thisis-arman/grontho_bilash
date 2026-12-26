import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import { BlogPost, useGetBlogCategoriesQuery, useGetBlogPostsQuery } from "../../redux/features/content/contentApi";
import { chip, chipRow, container, focus, inputClass, pageTitle } from "../../components/ui/page";
import Pagination from "../../utils/Pagination";
import { staticMeta, usePageMeta } from "../../utils/usePageMeta";
import { blogCategoryLabel, bnNumber } from "../../i18n/labels";

export const formatPostDate = (value?: string) =>
  value ? new Date(value).toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric" }) : "";

export const authorName = (post: BlogPost) => (typeof post.author === "object" ? post.author?.name : undefined);

const button = `inline-flex min-h-12 items-center rounded-xl border border-stone-300 bg-white px-5 text-base font-semibold text-stone-900 hover:border-stone-900 ${focus}`;

// One post in a list: words on the left, its cover (when it has one) on the right.
export const PostRow = ({ post }: { post: BlogPost }) => (
  <li className="border-b border-stone-200">
    <Link to={`/blogs/${post.slug}`} className={`group flex h-full items-start justify-between gap-4 rounded-lg py-6 ${focus}`}>
      <span className="min-w-0 flex-1">
        <span className="block break-words font-display text-xl font-bold leading-snug text-stone-900 decoration-amber-500 decoration-2 underline-offset-4 group-hover:underline sm:text-2xl">
          {post.title}
        </span>
        {post.excerpt && <span className="mt-2 line-clamp-2 text-base leading-relaxed text-stone-600">{post.excerpt}</span>}
        <span className="mt-2 flex flex-wrap gap-x-4 text-base text-stone-600">
          <span className="font-semibold text-stone-800">{blogCategoryLabel(post.category)}</span>
          <span>পড়তে {bnNumber(post.readingTime)} মিনিট</span>
        </span>
      </span>
      {post.coverImage && (
        <img
          src={post.coverImage}
          alt=""
          loading="lazy"
          className="mt-1 aspect-[1200/630] w-28 flex-shrink-0 rounded-lg border border-stone-200 bg-stone-100 object-contain sm:w-52"
        />
      )}
    </Link>
  </li>
);

const BlogList = () => {
  const [params, setParams] = useSearchParams();
  const search = params.get("search") ?? "";
  const category = params.get("category") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [searchInput, setSearchInput] = useState(search);

  usePageMeta(...staticMeta("/blogs"));

  const { data, isLoading, isFetching, isError, refetch } = useGetBlogPostsQuery({ page, limit: 10, search, category });
  const { data: categoriesData } = useGetBlogCategoriesQuery({ used: true });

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

  const posts = data?.data.data ?? [];
  const meta = data?.data.meta;
  const ielts = category === "IELTS";

  return (
    <div className="min-h-screen bg-stone-50 font-sans">
      <div className={`${container} pb-20 pt-8 sm:pt-12`}>
        <header className="mb-6">
          <h1 className={pageTitle}>{ielts ? "IELTS প্রিপারেশন" : "ব্লগ"}</h1>
          <p className="mt-2 max-w-2xl text-lg leading-relaxed text-stone-600">
            {ielts
              ? "কোচিং ছাড়াই কীভাবে পড়বে, কোন রিসোর্স ফ্রি, Speaking-এ কী জিজ্ঞেস করে।"
              : "পরীক্ষার রুটিন, পড়ার টিপস, IELTS আর পুরনো বই কেনার বুদ্ধি।"}
          </p>
        </header>

        <div className="relative mb-4 max-w-md">
          <Search size={20} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="কী নিয়ে পড়তে চাও?"
            aria-label="লেখা খুঁজো"
            className={`${inputClass} !pl-11`}
          />
        </div>

        <div role="group" aria-label="কী নিয়ে লেখা" className={`${chipRow} mb-6`}>
          <button type="button" onClick={() => update({ category: null })} aria-pressed={!category} className={chip(!category)}>
            সব লেখা
          </button>
          {(categoriesData?.data ?? []).map((name) => (
            <button key={name} type="button" onClick={() => update({ category: name })} aria-pressed={category === name} className={chip(category === name)}>
              {blogCategoryLabel(name)}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div aria-busy="true" className="border-t border-stone-200">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="border-b border-stone-200 py-6">
                <div className="h-6 w-3/5 animate-pulse rounded bg-stone-200 motion-reduce:animate-none" />
                <div className="mt-3 h-4 w-4/5 animate-pulse rounded bg-stone-200 motion-reduce:animate-none" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="border-t border-stone-200 py-12">
            <p className="mb-4 text-lg text-stone-700">লেখাগুলো আসেনি। নেট ঠিক আছে কিনা দেখে আবার চেষ্টা করো।</p>
            <button type="button" onClick={() => refetch()} className={button}>
              আবার চেষ্টা করো
            </button>
          </div>
        ) : posts.length === 0 ? (
          <div className="border-t border-stone-200 py-12">
            <p className="font-display text-xl font-bold text-stone-900">
              {search ? `"${search}" নিয়ে কোনো লেখা পাইনি` : "এখানে এখনো কোনো লেখা নেই"}
            </p>
            <p className="mb-4 mt-1 text-base text-stone-600">{search ? "অন্যভাবে লিখে দেখো, বা সব লেখা দেখো।" : "বাকি লেখাগুলো দেখতে পারো।"}</p>
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setParams({}, { replace: true });
              }}
              className={button}
            >
              সব লেখা দেখো
            </button>
          </div>
        ) : (
          <div className={isFetching ? "opacity-60" : ""}>
            <ul className="border-t border-stone-200">
              {posts.map((post) => (
                <PostRow key={post._id} post={post} />
              ))}
            </ul>
            {meta && (
              <div className="mt-10">
                <Pagination
                  page={meta.page}
                  totalPages={meta.totalPages}
                  onPageChange={(next) => {
                    update({ page: String(next) }, true);
                    window.scrollTo({ top: 0 });
                  }}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default BlogList;
