/* Hallmark · page: bookshelf · genre: editorial · theme: brand · v2.0.0 */
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, X } from "lucide-react";
import { focus, pageTitle } from "../../components/ui/page";
import { bnNumber } from "../../i18n/labels";
import { useGetShelfBooksQuery } from "../../redux/features/shelfBook/shelfBookApi";
import { staticMeta, usePageMeta } from "../../utils/usePageMeta";
import { primary, secondary } from "../tuitions/parts";
import { Book, CatalogBook, GENRES, Genre, genreOf, keyOf, parseCatalog, withAdded } from "./catalog";
import Picker from "./Picker";
import SharePicture from "./SharePicture";
import { onShelf, spineOf, useShelf } from "./shelf";

const Bookshelf = () => {
  usePageMeta(...staticMeta("/bookshelf"));
  const { books, add, remove } = useShelf();
  const mine = useMemo(() => new Set(books.map(keyOf)), [books]);

  const [own, setOwn] = useState<CatalogBook[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    import("./catalog.txt?raw").then((m) => setOwn(parseCatalog(m.default)), () => setFailed(true));
  }, []);
  useEffect(load, [load]);
  // The books visitors added. Without them the list still works.
  const { data: added } = useGetShelfBooksQuery();
  const catalog = useMemo(() => own && withAdded(own, added?.data ?? []), [own, added]);

  const [genre, setGenre] = useState<Genre | "">("");
  const [picking, setPicking] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [open, setOpen] = useState<Book | null>(null);
  const [fresh, setFresh] = useState("");

  const addBook = (book: Book) => {
    add(book);
    setFresh(keyOf(book));
  };
  const pick = (from: Genre | "") => {
    setGenre(from);
    // On a computer the list is always there.
    if (window.matchMedia("(min-width: 1024px)").matches) document.querySelector<HTMLInputElement>("#shelf-books input")?.focus();
    else setPicking(true);
  };
  const picker = <Picker catalog={catalog} failed={failed} onRetry={load} mine={mine} start={genre} onAdd={addBook} onRemove={remove} />;

  return (
    <div className="bg-white">
      <div className="mx-auto grid w-full max-w-7xl gap-x-14 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="min-w-0 pb-10 pt-8 sm:pt-12 lg:pb-16">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h1 className={pageTitle}>আমার বুকশেলফ</h1>
              <p className="mt-1 text-lg text-stone-600">{books.length ? `${bnNumber(books.length)}টা বই পড়া হয়েছে` : "যে বইগুলো পড়েছ, খুঁজে থাকে তোলো।"}</p>
            </div>
            {books.length > 0 && <button type="button" onClick={() => setSharing(true)} className={`${primary} hidden flex-shrink-0 lg:inline-flex`}>ছবি বানাও</button>}
          </div>
          <div className="mt-4 grid gap-x-10 gap-y-5 md:grid-cols-2">
            {GENRES.map((g) => (
              <Shelf key={g.value} genre={g.value} books={onShelf(books, g.value)} fresh={fresh} onOpen={setOpen} onAdd={() => pick(g.value)} />
            ))}
          </div>
        </div>
        <aside id="shelf-books" aria-label="বইয়ের লিস্ট" className="sticky top-20 hidden h-[calc(100vh-6rem)] flex-col border-l border-stone-200 pl-8 pt-8 lg:flex">
          <h2 className="font-display text-2xl font-bold text-stone-900">কোন বইটা পড়েছ?</h2>
          {picker}
        </aside>
      </div>

      <div className="sticky z-30 flex gap-3 border-t border-stone-200 bg-white px-4 py-2.5 lg:hidden print:hidden" style={{ bottom: "calc(4rem + env(safe-area-inset-bottom))" }}>
        {books.length > 0 && <button type="button" onClick={() => setSharing(true)} className={`${secondary} flex-1`}>ছবি বানাও</button>}
        <button type="button" onClick={() => pick("")} className={`${primary} flex-1`}>বই যোগ করো</button>
      </div>

      {picking && <Sheet title="কোন বইটা পড়েছ?" tall onClose={() => setPicking(false)}>{picker}</Sheet>}
      {sharing && <Sheet title="তোমার বুকশেলফ" onClose={() => setSharing(false)}><SharePicture books={books} /></Sheet>}
      {open && (
        <Sheet title={open.title} onClose={() => setOpen(null)}>
          <p className="text-base text-stone-600">{open.author}, {genreOf(open.genre).bn}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" onClick={() => { remove(keyOf(open)); setOpen(null); }} className={secondary}>থাক থেকে সরাও</button>
            <Link to="/user/add-product" className={secondary}>বইটা বেচে দাও</Link>
          </div>
        </Sheet>
      )}
    </div>
  );
};

interface ShelfProps {
  genre: Genre;
  books: Book[];
  fresh: string;
  onOpen: (book: Book) => void;
  onAdd: () => void;
}

const Shelf = ({ genre, books, fresh, onOpen, onAdd }: ShelfProps) => {
  const { bn, deep, pale } = genreOf(genre);
  const row = useRef<HTMLDivElement>(null);
  const isFresh = books.some((b) => keyOf(b) === fresh);
  // A new book goes to the end of the shelf: slide there so it is seen.
  useEffect(() => {
    if (isFresh && row.current) row.current.scrollLeft = row.current.scrollWidth;
  }, [books.length, isFresh]);

  return (
    <section aria-label={bn}>
      <div ref={row} className="flex h-[13rem] items-end gap-0.5 overflow-x-auto overflow-y-hidden pt-3 [scrollbar-width:none]">
        {books.map((book, i) => {
          const key = keyOf(book);
          const spine = spineOf(book);
          const leans = books.length > 2 && i === books.length - 1;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onOpen(book)}
              aria-label={`${book.title}, ${book.author}`}
              className={`relative flex flex-shrink-0 items-center justify-center rounded-t focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-500 ${leans ? "ml-6 origin-bottom-left -rotate-[7deg]" : "transition-transform hover:-translate-y-2 motion-reduce:transition-none"} ${key === fresh ? "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-12 motion-safe:duration-500" : ""}`}
              style={{ width: spine.width, height: spine.height, background: spine.pale ? pale : deep, color: spine.pale ? deep : "#fff" }}
            >
              <span aria-hidden="true" className="absolute inset-x-0 top-[7px] h-[1.5px] bg-current opacity-45" />
              <span className="overflow-hidden text-center text-[15px] font-semibold leading-[1.2] [writing-mode:vertical-rl]" style={{ maxHeight: spine.height - 20, maxWidth: spine.width - 4 }}>{book.title}</span>
            </button>
          );
        })}
        <button type="button" onClick={onAdd} aria-label={`${bn} থাকে বই যোগ করো`} className={`grid h-[9.4rem] w-11 flex-shrink-0 place-items-center rounded-t border-[1.5px] border-b-0 border-dashed border-stone-400 text-stone-600 hover:border-stone-900 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-500 ${books.length > 2 ? "ml-4" : ""}`}>
          <Plus size={20} aria-hidden="true" />
        </button>
      </div>
      <div className="flex justify-between gap-3 border-t-[3px] border-stone-900 pt-1.5 text-base">
        <h2 className="font-semibold text-stone-900">{bn}</h2>
        <span className="text-stone-600">{books.length ? `${bnNumber(books.length)}টা` : "এখনো ফাঁকা"}</span>
      </div>
    </section>
  );
};

// A native dialog: it keeps the focus inside and closes with Esc by itself.
const Sheet = ({ title, tall, onClose, children }: { title: string; tall?: boolean; onClose: () => void; children: ReactNode }) => {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog?.close();
      document.body.style.overflow = "";
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => e.target === ref.current && onClose()}
      className={`fixed inset-x-0 bottom-0 top-auto m-0 mx-auto w-full max-w-lg rounded-t-3xl bg-white p-0 text-stone-900 backdrop:bg-black/60 sm:bottom-auto sm:top-[6vh] sm:rounded-3xl ${tall ? "h-[calc(100dvh-4rem)] max-h-none" : "max-h-[92dvh]"}`}
    >
      <div className={`flex flex-col px-5 pb-5 pt-3 ${tall ? "h-full pb-0" : ""}`}>
        <div className="flex flex-shrink-0 items-start justify-between gap-3">
          <h2 className="min-w-0 break-words pt-1.5 font-display text-2xl font-bold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="বন্ধ করো" className={`grid h-11 w-11 flex-shrink-0 place-items-center rounded-lg ${focus}`}><X size={22} aria-hidden="true" /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
};

export default Bookshelf;
