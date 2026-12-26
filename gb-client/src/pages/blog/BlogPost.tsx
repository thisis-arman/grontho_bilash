import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { ChevronDown, ChevronLeft, Link2, Star } from "lucide-react";
import { toast } from "sonner";
import Markdown, { headingId } from "../../components/content/Markdown";
import { backLink, container, focus, sectionTitle, textLink } from "../../components/ui/page";
import { useGetBlogPostQuery } from "../../redux/features/content/contentApi";
import { usePageMeta } from "../../utils/usePageMeta";
import { articleJsonLd, faqFromMarkdown, faqJsonLd } from "../../utils/structuredData";
import { authorName, formatPostDate, PostRow } from "./BlogList";
import { blogCategoryLabel, bnNumber } from "../../i18n/labels";

const shareClass = `inline-flex min-h-12 items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 text-base font-semibold text-stone-800 transition-colors hover:border-stone-900 ${focus}`;

const ShareButtons = ({ title }: { title: string }) => {
  const url = window.location.href;
  const encoded = encodeURIComponent(url);

  return (
    <div className="flex flex-wrap gap-2">
      <a href={`https://www.facebook.com/sharer/sharer.php?u=${encoded}`} target="_blank" rel="noopener noreferrer" className={shareClass}>
        ফেসবুক
      </a>
      <a href={`https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`} target="_blank" rel="noopener noreferrer" className={shareClass}>
        হোয়াটসঅ্যাপ
      </a>
      <button
        type="button"
        className={shareClass}
        onClick={() =>
          navigator.clipboard
            .writeText(url)
            .then(() => toast.success("লিংক কপি হয়েছে"))
            .catch(() => toast.error("লিংক কপি করা যায়নি"))
        }
      >
        <Link2 size={18} aria-hidden="true" /> লিংক কপি করো
      </button>
    </div>
  );
};

// The "## " headings of a post, for its contents list.
const contentsOf = (source = "") => {
  let inCode = false;
  return source.split("\n").flatMap((line) => {
    if (line.startsWith("```")) inCode = !inCode;
    const title = !inCode && /^##\s+(.+)$/.exec(line.trim())?.[1];
    return title ? [title.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*_`]/g, "").trim()] : [];
  });
};

const Contents = ({ items }: { items: string[] }) => (
  <ul>
    {items.map((title) => (
      <li key={title}>
        <a href={`#${headingId(title)}`} className={`flex min-h-11 items-center rounded py-1.5 text-base leading-snug text-stone-700 hover:text-stone-950 hover:underline ${focus}`}>
          {title}
        </a>
      </li>
    ))}
  </ul>
);

const BlogPost = () => {
  const { slug = "" } = useParams();
  const { data, isLoading, isError, error } = useGetBlogPostQuery(slug);
  const post = data?.data.post;
  const related = data?.data.related ?? [];
  const contents = contentsOf(post?.content);
  const faq = post ? faqFromMarkdown(post.content) : [];

  // The page may have arrived server-rendered (gb-server blog.page.ts); tell
  // main.tsx it can swap that copy for this one now that the post is here.
  useEffect(() => {
    if (post || isError) window.dispatchEvent(new Event("gb:page-ready"));
  }, [post, isError]);

  usePageMeta(post?.title, post?.excerpt, post?.coverImage, {
    type: "article",
    jsonLd: post
      ? {
          "@context": "https://schema.org",
          "@graph": [
            (({ "@context": _ctx, ...article }) => article)(
              articleJsonLd({
                type: "BlogPosting",
                title: post.title,
                path: `/blogs/${post.slug}`,
                description: post.excerpt,
                image: post.coverImage,
                authorName: authorName(post),
                publishedAt: post.publishedAt,
                updatedAt: post.updatedAt,
              })
            ),
            ...(faq.length ? [faqJsonLd(faq)] : []),
          ],
        }
      : null,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-stone-50">
        <div className={`${container} pt-12`} aria-busy="true">
          <div className="h-10 w-4/5 animate-pulse rounded bg-stone-200 motion-reduce:animate-none" />
          <div className="mt-4 h-5 w-3/5 animate-pulse rounded bg-stone-200 motion-reduce:animate-none" />
        </div>
      </div>
    );
  }

  if (isError || !post) {
    const notFound = (error as { status?: number })?.status === 404;
    return (
      <div className="min-h-screen bg-stone-50 font-sans">
        <div className={`${container} py-16`}>
          <h1 className={sectionTitle}>{notFound ? "লেখাটা পাওয়া যায়নি" : "লেখাটা আসেনি"}</h1>
          <p className="mb-3 mt-2 text-lg text-stone-600">{notFound ? "হয়তো সরানো হয়েছে, বা লিংকে ভুল আছে।" : "নেট ঠিক আছে কিনা দেখে পেজটা আবার খোলো।"}</p>
          <Link to="/blogs" className={textLink}>
            সব লেখা দেখো
          </Link>
        </div>
      </div>
    );
  }

  const review = post.category === "Book Review" ? post.bookReview : undefined;
  const rating = review?.rating ?? 0;

  const showContents = contents.length > 2;

  return (
    <div className="min-h-screen bg-stone-50 font-sans">
      <article className={`${container} pb-16 pt-6 sm:pt-8 lg:grid lg:grid-cols-[minmax(0,46rem)_minmax(0,1fr)] lg:gap-x-16`}>
        <header className="lg:col-span-2">
          <Link to="/blogs" className={backLink}>
            <ChevronLeft size={18} aria-hidden="true" /> সব লেখা
          </Link>
          <h1 className="mt-1 max-w-4xl break-words font-display text-3xl font-extrabold leading-tight text-stone-900 sm:text-5xl">{post.title}</h1>
          {post.excerpt && <p className="mt-3 max-w-3xl text-lg leading-relaxed text-stone-600">{post.excerpt}</p>}
          <p className="mt-3 flex flex-wrap items-center gap-x-4 text-base text-stone-600">
            <Link to={`/blogs?category=${encodeURIComponent(post.category)}`} className={textLink}>
              {blogCategoryLabel(post.category)}
            </Link>
            {authorName(post) && <span>{authorName(post)}</span>}
            <span>{formatPostDate(post.publishedAt)}</span>
            <span>পড়তে {bnNumber(post.readingTime)} মিনিট</span>
          </p>
        </header>

        <div className="min-w-0">
          {post.coverImage && <img src={post.coverImage} alt="" className="mt-6 h-auto w-full rounded-2xl border border-stone-200 bg-stone-100" />}

          {showContents && (
            <details className="group mt-6 border-y border-stone-200 lg:hidden">
              <summary className={`flex min-h-12 cursor-pointer list-none items-center justify-between rounded text-base font-bold text-stone-900 [&::-webkit-details-marker]:hidden ${focus}`}>
                এই লেখায় কী কী আছে
                <ChevronDown size={20} aria-hidden="true" className="group-open:rotate-180" />
              </summary>
              <nav aria-label="এই লেখায় কী কী আছে" className="pb-3">
                <Contents items={contents} />
              </nav>
            </details>
          )}

          {review && (review.bookTitle || rating > 0) && (
            <aside className="mt-6 border-y border-stone-200 py-4">
              {review.bookTitle && <p className="font-display text-xl font-bold text-stone-900">{review.bookTitle}</p>}
              {review.bookAuthor && <p className="text-base text-stone-600">লেখক: {review.bookAuthor}</p>}
              {rating > 0 && (
                <p className="mt-2 flex items-center gap-0.5" role="img" aria-label={`৫-এর মধ্যে ${bnNumber(rating)} রেটিং`}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star key={n} size={20} aria-hidden="true" className={n <= rating ? "fill-amber-400 text-amber-500" : "text-stone-300"} />
                  ))}
                </p>
              )}
              {review.bookTitle && (
                <Link to={`/books?search=${encodeURIComponent(review.bookTitle)}`} className={textLink}>
                  বইটা এখানে আছে কিনা দেখো
                </Link>
              )}
            </aside>
          )}

          <Markdown>{post.content ?? ""}</Markdown>

          <div className="mt-10 border-t border-stone-200 pt-6">
            <p className="mb-3 text-lg font-bold text-stone-900">কাজে লাগলে বন্ধুদেরও পাঠাও</p>
            <ShareButtons title={post.title} />
          </div>
        </div>

        {showContents && (
          <nav aria-labelledby="post-contents" className="mt-6 hidden max-h-[calc(100vh-7rem)] self-start overflow-y-auto border-l border-stone-200 pl-6 lg:sticky lg:top-24 lg:block">
            <p id="post-contents" className="mb-1 text-base font-bold text-stone-900">
              এই লেখায় কী কী আছে
            </p>
            <Contents items={contents} />
          </nav>
        )}
      </article>

      {related.length > 0 && (
        <section className={`${container} pb-20`}>
          <h2 className={sectionTitle}>এগুলোও পড়তে পারো</h2>
          <ul className="mt-3 border-t border-stone-200">
            {related.map((item) => (
              <PostRow key={item._id} post={item} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

export default BlogPost;
