import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { container, focus, pageTitle, textLink } from "../ui/page";

// Frame for the plain reading pages: About, FAQ, Contact, Terms, Privacy.
export const InfoPage = ({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) => (
  <div className="min-h-screen bg-stone-50 font-sans">
    <div className={`${container} pb-20 pt-8 sm:pt-12`}>
      <header className="max-w-3xl">
        <h1 className={pageTitle}>{title}</h1>
        {intro && <p className="mt-3 text-lg leading-relaxed text-stone-600">{intro}</p>}
      </header>
      {children}
    </div>
  </div>
);

export interface Question {
  q: string;
  a: string;
  links?: { to: string; label: string }[];
}

export const Questions = ({ items }: { items: Question[] }) => (
  <div className="max-w-3xl border-t border-stone-200">
    {items.map(({ q, a, links }) => (
      <details key={q} className="group border-b border-stone-200">
        <summary
          className={`flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded py-3 text-lg font-bold leading-snug text-stone-900 [&::-webkit-details-marker]:hidden ${focus}`}
        >
          {q}
          <ChevronDown size={20} aria-hidden="true" className="flex-shrink-0 text-stone-500 group-open:rotate-180" />
        </summary>
        <div className="pb-5">
          <p className="text-base leading-relaxed text-stone-700">{a}</p>
          {links && (
            <p className="mt-1 flex flex-wrap gap-x-5">
              {links.map((link) => (
                <Link key={link.to} to={link.to} className={textLink}>
                  {link.label}
                </Link>
              ))}
            </p>
          )}
        </div>
      </details>
    ))}
  </div>
);

export const questionsJsonLd = (items: Question[]) => ({
  "@type": "FAQPage",
  mainEntity: items.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
});

// Heading + paragraphs, for the terms and privacy pages.
export const Clauses = ({ items }: { items: { title: string; text: string }[] }) => (
  <div className="mt-8 max-w-3xl space-y-8 border-t border-stone-200 pt-8">
    {items.map(({ title, text }) => (
      <section key={title}>
        <h2 className="font-display text-xl font-bold text-stone-900">{title}</h2>
        <p className="mt-2 text-base leading-relaxed text-stone-700">{text}</p>
      </section>
    ))}
  </div>
);
