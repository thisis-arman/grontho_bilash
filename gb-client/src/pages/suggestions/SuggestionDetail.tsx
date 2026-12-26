import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ChevronLeft, Download, FileText, X } from "lucide-react";
import Markdown from "../../components/content/Markdown";
import { formatBytes } from "../../components/content/useUpload";
import {
  Attachment,
  ContentKind,
  useGetSuggestionQuery,
  useRecordSuggestionDownloadMutation,
} from "../../redux/features/content/contentApi";
import { usePageMeta } from "../../utils/usePageMeta";
import { articleJsonLd } from "../../utils/structuredData";
import { SITE_URL } from "../../utils/usePageMeta";
import { KIND_TEXT, SuggestionCard } from "./SuggestionList";
import { bnNumber, examLevelLabel } from "../../i18n/labels";
import { backLink, container, pageTitle, sectionTitle } from "../../components/ui/page";
import { primary, secondary } from "../jobs/JobCard";
import WhatsAppButton from "../../components/WhatsAppButton";

// Cloudinary's fl_attachment makes the browser save the file instead of
// opening it.
const downloadUrl = (url: string) =>
  url.includes("/upload/") ? url.replace("/upload/", "/upload/fl_attachment/") : url;

const SuggestionDetail = ({ kind = "suggestion" }: { kind?: ContentKind }) => {
  const text = KIND_TEXT[kind];
  const { slug = "" } = useParams();
  const { data, isLoading, isError, error } = useGetSuggestionQuery({ slug, kind });
  const [recordDownload] = useRecordSuggestionDownloadMutation();
  const [lightbox, setLightbox] = useState<Attachment | null>(null);

  const item = data?.data.suggestion;
  const related = data?.data.related ?? [];
  usePageMeta(item ? `${item.title}${kind === "question" ? " – বিগত সালের প্রশ্ন" : " – সাজেশন"}` : undefined, item?.summary || (item ? `${item.subject} ${text.noun}, ফ্রি PDF ডাউনলোড।` : undefined), undefined, {
    type: "article",
    jsonLd: item
      ? {
          "@context": "https://schema.org",
          "@graph": [
            (({ "@context": _ctx, ...article }) => article)(
              articleJsonLd({
                title: item.title,
                path: `${text.path}/${item.slug}`,
                description: item.summary,
                authorName: item.preparedBy,
                publishedAt: item.publishedAt,
                updatedAt: item.updatedAt,
              })
            ),
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: text.title, item: `${SITE_URL}${text.path}` },
                { "@type": "ListItem", position: 2, name: examLevelLabel(item.level), item: `${SITE_URL}${text.path}?level=${encodeURIComponent(item.level)}` },
                { "@type": "ListItem", position: 3, name: item.title, item: `${SITE_URL}${text.path}/${item.slug}` },
              ],
            },
          ],
        }
      : null,
  });

  if (isLoading) {
    return (
      <div className={`${container} min-h-screen py-14`} aria-busy="true">
        <div className="h-10 w-2/3 rounded bg-stone-200" />
        <div className="mt-8 h-64 rounded-2xl bg-stone-200" />
      </div>
    );
  }

  if (isError || !item) {
    const notFound = (error as { status?: number })?.status === 404;
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className={sectionTitle}>{notFound ? `এই ${text.noun}টা আর নেই` : "লোড হলো না"}</h1>
        <p className="mt-2 text-stone-600">
          {notFound ? "সরিয়ে নেওয়া হয়েছে, বা লিংকটা ভুল।" : "নেট ঠিক আছে তো? একটু পরে আবার দেখো।"}
        </p>
        <Link to={text.path} className={`${primary} mt-6 px-5`}>
          সব {text.noun} দেখো
        </Link>
      </div>
    );
  }

  const pdfs = item.attachments.filter((a) => a.kind === "pdf");
  const images = item.attachments.filter((a) => a.kind === "image");

  const facts = [
    ["পরীক্ষা", examLevelLabel(item.level)],
    ["সাবজেক্ট", item.subjectCode ? `${item.subject} (${item.subjectCode})` : item.subject],
    ["প্রোগ্রাম", item.program],
    ["ডিপার্টমেন্ট", item.department],
    ["বর্ষ", item.academicYear],
    [kind === "question" ? "সাল" : "পরীক্ষার সাল", item.examYear ? bnNumber(item.examYear) : undefined],
    [kind === "question" ? "বোর্ড / প্রতিষ্ঠান" : "প্রতিষ্ঠান", item.institution],
    ["বানিয়েছে", item.preparedBy],
    ["কোথা থেকে", item.source],
    ["আপডেট", item.updatedAt ? new Date(item.updatedAt).toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric" }) : undefined],
  ].filter(([, value]) => value);

  return (
    <div className="min-h-screen bg-stone-50 font-sans">
      <div className={`${container} pb-16 pt-3 sm:pt-6`}>
        <Link to={`${text.path}?level=${encodeURIComponent(item.level)}`} className={backLink}>
          <ChevronLeft size={18} aria-hidden="true" /> {text.title}: {examLevelLabel(item.level)}
        </Link>
        <h1 className={`${pageTitle} mt-1 max-w-4xl`}>{item.title}</h1>
        {item.summary && <p className="mt-3 max-w-3xl text-lg leading-relaxed text-stone-600">{item.summary}</p>}

        <div className="gap-x-12 lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
          <div className="min-w-0">
            {pdfs.length > 0 && (
              <section className="mt-10" aria-labelledby="files-heading">
                <h2 id="files-heading" className={`${sectionTitle} mb-3`}>
                  ফাইল
                </h2>
                <ul className="space-y-3">
                  {pdfs.map((file) => (
                    <li
                      key={file.url}
                      className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
                          <FileText size={22} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="break-words text-base font-semibold text-stone-900">{file.name}</p>
                          <p className="text-base text-stone-600">PDF{file.size ? `, ${formatBytes(file.size)}` : ""}</p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <a
                          href={file.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`${secondary} flex-1 px-4 sm:flex-none`}
                        >
                          খুলে দেখো
                        </a>
                        <a
                          href={downloadUrl(file.url)}
                          onClick={() => recordDownload(item.slug)}
                          className={`${primary} flex-1 gap-2 px-4 sm:flex-none`}
                        >
                          <Download size={15} aria-hidden="true" /> ডাউনলোড
                        </a>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {images.length > 0 && (
              <section className="mt-10" aria-labelledby="images-heading">
                <h2 id="images-heading" className="mb-4 font-display text-xl font-bold text-stone-900">
                  ছবি
                </h2>
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {images.map((image) => (
                    <li key={image.url}>
                      <button
                        type="button"
                        onClick={() => setLightbox(image)}
                        className="group block w-full overflow-hidden rounded-xl border border-stone-200 bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <img
                          src={image.url}
                          alt={image.name}
                          loading="lazy"
                          className="aspect-[3/4] w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {item.body && (
              <section className="mt-6 max-w-[44rem] text-base sm:text-lg">
                <Markdown>{item.body}</Markdown>
              </section>
            )}

          </div>

          <aside className="mt-8 border-t border-stone-200 pt-6 lg:sticky lg:top-24 lg:mt-6 lg:border-t-0 lg:pt-0">
            <dl className="space-y-3">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-base text-stone-600">{label}</dt>
                  <dd className="break-words text-base font-semibold leading-snug text-stone-900">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 text-base leading-relaxed text-stone-600">
              {kind === "question"
                ? "আগের পরীক্ষার প্রশ্ন, প্র্যাকটিসের জন্য। ভুল চোখে পড়লে আমাদের বলো।"
                : "ঠিক এগুলোই পরীক্ষায় আসবে, এমন কথা নেই। পুরো সিলেবাসটাও দেখে নিও।"}
            </p>
            <p className="mb-3 mt-6 text-base font-semibold text-stone-900">অন্য কোনো {text.noun} লাগবে?</p>
            <WhatsAppButton message={`${text.request}`}>WhatsApp-এ চাও</WhatsAppButton>
          </aside>
        </div>
      </div>

      {related.length > 0 && (
        <section className="border-t border-stone-200 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
            <h2 className={`${sectionTitle} mb-5`}>আরও {text.noun}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((r) => (
                <SuggestionCard key={r._id} item={{ ...r, kind: r.kind ?? kind }} />
              ))}
            </div>
          </div>
        </section>
      )}

      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.name}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightbox(null)}
          onKeyDown={(e) => e.key === "Escape" && setLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            autoFocus
            aria-label="বন্ধ করো"
            className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
          >
            <X size={22} aria-hidden="true" />
          </button>
          <img
            src={lightbox.url}
            alt={lightbox.name}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] max-w-full rounded-xl object-contain"
          />
          <a
            href={downloadUrl(lightbox.url)}
            onClick={(e) => {
              e.stopPropagation();
              recordDownload(item.slug);
            }}
            className={`${secondary} absolute bottom-6 gap-2 px-5`}
          >
            <Download size={15} aria-hidden="true" /> ডাউনলোড
          </a>
        </div>
      )}
    </div>
  );
};

export default SuggestionDetail;
