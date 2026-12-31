import { FormEvent, useDeferredValue, useEffect, useMemo, useState } from "react";
import { Check, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "../../components/dashboard/ui";
import { chip } from "../../components/ui/page";
import { bnNumber } from "../../i18n/labels";
import { useAddShelfBookMutation } from "../../redux/features/shelfBook/shelfBookApi";
import { control, primary, Problem, secondary } from "../tuitions/parts";
import { Book, CatalogBook, GENRES, Genre, genreOf, searchBooks } from "./catalog";

// The list to pick books from: beside the shelves on a computer, in a sheet on a phone.

const PAGE = 50;
const inset = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-500";

interface Props {
  catalog: CatalogBook[] | null;
  failed: boolean;
  onRetry: () => void;
  mine: Set<string>;
  start: Genre | "";
  onAdd: (book: Book) => void;
  onRemove: (key: string) => void;
}

const Picker = ({ catalog, failed, onRetry, mine, start, onAdd, onRemove }: Props) => {
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState<Genre | "">(start);
  const [shown, setShown] = useState(PAGE);
  const [writing, setWriting] = useState(false);
  const asked = useDeferredValue(query);
  const found = useMemo(() => (catalog ? searchBooks(catalog, asked, genre) : []), [catalog, asked, genre]);

  useEffect(() => setGenre(start), [start]);
  useEffect(() => setShown(PAGE), [asked, genre]);

  if (writing) {
    return (
      <OwnBook
        title={query.trim()}
        genre={genre}
        onBack={() => setWriting(false)}
        onAdd={(book) => {
          onAdd(book);
          setWriting(false);
          setQuery("");
        }}
      />
    );
  }

  return (
    <>
      <label className="relative mt-3 block flex-shrink-0">
        <span className="sr-only">বই বা লেখকের নাম</span>
        <Search size={20} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-3.5 text-stone-600" />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="বই বা লেখকের নাম" autoComplete="off" className={`${control} pl-11`} />
      </label>
      <div className="mt-2 flex flex-shrink-0 gap-5 overflow-x-auto border-b border-stone-200 [scrollbar-width:none]">
        {[{ value: "" as const, bn: "সব" }, ...GENRES].map((g) => (
          <button
            key={g.value}
            type="button"
            aria-pressed={genre === g.value}
            onClick={() => setGenre(g.value)}
            className={`min-h-11 whitespace-nowrap border-b-[3px] text-base ${inset} ${genre === g.value ? "border-amber-400 font-semibold text-stone-900" : "border-transparent text-stone-600 hover:text-stone-900"}`}
          >
            {g.bn}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4">
        {!catalog ? (
          failed ? (
            <button type="button" onClick={onRetry} className={`${secondary} mt-5`}>লিস্ট আসেনি, আবার চেষ্টা করো</button>
          ) : (
            <p className="py-5 text-base text-stone-600">বইয়ের লিস্ট আসছে...</p>
          )
        ) : (
          <>
            <p role="status" className="sr-only">{asked ? `${bnNumber(found.length)}টা বই পাওয়া গেছে` : ""}</p>
            <ul>
              {found.slice(0, shown).map((book) => {
                const on = mine.has(book.key);
                return (
                  <li key={book.key} className="border-b border-stone-200">
                    <button type="button" aria-pressed={on} onClick={() => (on ? onRemove(book.key) : onAdd(book))} className={`flex min-h-16 w-full items-center gap-3 py-2 text-left hover:bg-stone-100 ${inset}`}>
                      <span aria-hidden="true" className="h-10 w-2.5 flex-shrink-0 rounded-sm dark:brightness-150" style={{ background: genreOf(book.genre).deep }} />
                      <span className="min-w-0 flex-1 text-base leading-snug text-stone-900">
                        <span className="block break-words">{book.title}</span>
                        <span className="block text-[15px] text-stone-600">{book.author}</span>
                      </span>
                      <span aria-hidden="true" className={`mr-1 grid h-8 w-8 flex-shrink-0 place-items-center rounded-lg border ${on ? "border-amber-400 bg-amber-400 text-stone-900" : "border-stone-400 text-stone-700"}`}>
                        {on ? <Check size={18} /> : <Plus size={18} />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {found.length > shown && (
              <button type="button" onClick={() => setShown((n) => n + PAGE)} className={`${secondary} mt-4 w-full`}>আরো বই দেখাও</button>
            )}
          </>
        )}
        <div className="pt-5">
          <p className="text-base text-stone-700">{catalog && asked && !found.length ? "এই নামে কিছু পেলাম না।" : "তোমার বইটা লিস্টে নেই?"}</p>
          <button type="button" onClick={() => setWriting(true)} className={`${secondary} mt-2`}>নিজে লিখে যোগ করো</button>
        </div>
      </div>
    </>
  );
};

const OwnBook = ({ title: first, genre: from, onBack, onAdd }: { title: string; genre: Genre | ""; onBack: () => void; onAdd: (book: Book) => void }) => {
  const [title, setTitle] = useState(first);
  const [author, setAuthor] = useState("");
  const [genre, setGenre] = useState<Genre | "">(from);
  const [tried, setTried] = useState(false);
  const [send, { isLoading }] = useAddShelfBookMutation();
  const problem = (bad: boolean, text: string) => (tried && bad ? text : "");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const book = { title: title.trim(), author: author.trim() };
    if (!book.title || book.author.length < 2 || !genre) return setTried(true);
    try {
      await send({ ...book, genre }).unwrap();
      onAdd({ ...book, genre });
      toast.success("বইটা তোমার থাকে উঠেছে। আমরা দেখে সবার লিস্টেও দেব।");
    } catch (error) {
      const status = (error as { status?: unknown }).status;
      // The server turned the words down: say why. Anything else (no internet,
      // too many tries) must not keep the book off their own shelf.
      if (status === 400) return void toast.error(errorMessage(error, "নামটা আবার দেখো"));
      onAdd({ ...book, genre });
      toast.success("বইটা তোমার থাকে উঠেছে।");
    }
  };

  return (
    <form onSubmit={submit} noValidate className="min-h-0 flex-1 space-y-5 overflow-y-auto px-0.5 pb-6 pt-4">
      <label className="block text-base font-semibold text-stone-900">
        বইয়ের নাম
        <input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} aria-invalid={tried && !title.trim()} className={`${control} mt-1.5 font-normal`} />
        <Problem text={problem(!title.trim(), "বইয়ের নাম লেখো।")} />
      </label>
      <label className="block text-base font-semibold text-stone-900">
        লেখক
        <input value={author} maxLength={80} onChange={(e) => setAuthor(e.target.value)} aria-invalid={tried && author.trim().length < 2} className={`${control} mt-1.5 font-normal`} />
        <Problem text={problem(author.trim().length < 2, "লেখকের নাম লেখো।")} />
      </label>
      <fieldset>
        <legend className="text-base font-semibold text-stone-900">কোন থাকে যাবে?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {GENRES.map((g) => (
            <button key={g.value} type="button" aria-pressed={genre === g.value} onClick={() => setGenre(g.value)} className={chip(genre === g.value)}>{g.bn}</button>
          ))}
        </div>
        <Problem text={problem(!genre, "একটা থাক বেছে নাও।")} />
      </fieldset>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={isLoading} className={primary}>{isLoading ? "যোগ হচ্ছে..." : "থাকে তোলো"}</button>
        <button type="button" onClick={onBack} className={secondary}>ফিরে যাও</button>
      </div>
    </form>
  );
};

export default Picker;
