import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { BookOpen, BriefcaseBusiness, ChevronDown, GraduationCap, Home, Menu, Moon, Search, ShoppingCart, Sun, X, type LucideIcon } from "lucide-react";
import SearchBox from "../components/search/SearchBox";
import { useTheme } from "../theme/ThemeProvider";
import { Count, Logo } from "./Navbar";
import { BOOKS, isIn, isSection, isUnder, JOBS, MENU, STUDY, TOOLS_MENU, TUITIONS, type MenuSection } from "./menu";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-500";
const iconButton = `relative flex h-11 w-11 items-center justify-center rounded-full text-stone-800 active:bg-stone-100 ${focus}`;
const row = `flex min-h-[3.75rem] w-full items-center justify-between text-left text-xl font-semibold text-stone-900 ${focus}`;

interface Props {
  signedIn: boolean;
  accountLinks: { to: string; label: string }[];
  bagCount: number;
  onLogout: () => void;
}

type SheetName = "study" | "menu" | "search";

export const MobileNav = ({ signedIn, accountLinks, bagCount, onLogout }: Props) => {
  const { pathname, search } = useLocation();
  const { theme, toggleTheme } = useTheme();
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const close = () => setSheet(null);

  useEffect(close, [pathname, search]);

  const isBooks = isUnder(pathname, "/books");
  const inMenu = !isBooks && [BOOKS, TOOLS_MENU, TUITIONS].some((m) => isIn(pathname, m));
  // The book page has its own bottom bar with the price and the buy button,
  // and an exam has one to go from question to question.
  const hasOwnBar = /^\/(products|exams)\/./.test(pathname);

  return (
    <>
      <header className="sticky top-0 z-50 flex h-16 items-center justify-between gb-glass gb-glass-top pl-4 pr-2 font-sans lg:hidden print:hidden">
        <Logo />
        <div className="flex items-center">
          <button type="button" aria-label="খুঁজো" aria-haspopup="dialog" onClick={() => setSheet("search")} className={iconButton}>
            <Search size={22} aria-hidden="true" />
          </button>
          <Link to="/cart" aria-label={bagCount ? `কার্ট, ${bagCount}টি বই` : "কার্ট"} className={iconButton}>
            <ShoppingCart size={22} aria-hidden="true" />
            {bagCount > 0 && <Count n={bagCount} />}
          </Link>
        </div>
      </header>

      {!hasOwnBar && (
        <nav
          aria-label="নিচের মেনু"
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 gb-glass gb-glass-bottom font-sans lg:hidden print:hidden"
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          <Tab icon={Home} label="হোম" to="/" active={pathname === "/"} />
          <Tab icon={BookOpen} label="বই" to="/books" active={isBooks} />
          <Tab icon={GraduationCap} label="পড়াশোনা" active={isIn(pathname, STUDY)} open={sheet === "study"} onClick={() => setSheet("study")} />
          <Tab icon={BriefcaseBusiness} label={JOBS.name} to={JOBS.link} active={isIn(pathname, JOBS)} />
          <Tab icon={Menu} label="মেনু" active={inMenu} open={sheet === "menu"} onClick={() => setSheet("menu")} />
        </nav>
      )}

      {sheet === "study" && (
        <Sheet title={STUDY.name} onClose={close}>
          <Groups section={STUDY} pathname={pathname} />
        </Sheet>
      )}

      {sheet === "search" && (
        <Sheet title="কী খুঁজছ?" onClose={close} full>
          <div className="px-1 pt-1">
            <SearchBox id="phone-search" autoFocus placeholder="বই, সাজেশন বা কোর্স" />
          </div>
        </Sheet>
      )}

      {sheet === "menu" && (
        <Sheet title="মেনু" onClose={close} full>
          <ul className="px-1">
            {MENU.map((item) => (
              <li key={item.name} className="border-b border-stone-200">
                {isSection(item) ? (
                  // One name for all: opening a section closes the one before.
                  <details name="gb-menu" className="group">
                    <summary className={`${row} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
                      {item.name}
                      <ChevronDown size={20} aria-hidden="true" className="text-stone-500 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                    </summary>
                    <Groups section={item} pathname={pathname} />
                  </details>
                ) : (
                  <Link to={item.link} aria-current={isIn(pathname, item) ? "page" : undefined} className={row}>
                    {item.name}
                  </Link>
                )}
              </li>
            ))}
          </ul>

          <ul className="mt-4 px-1">
            {signedIn &&
              accountLinks.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className={`flex min-h-12 items-center text-lg text-stone-800 ${focus}`}>
                    {l.label}
                  </Link>
                </li>
              ))}
            <li>
              <button type="button" onClick={toggleTheme} className={`flex min-h-12 w-full items-center justify-between text-lg text-stone-800 ${focus}`}>
                {theme === "dark" ? "লাইট মোড" : "ডার্ক মোড"}
                {theme === "dark" ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
              </button>
            </li>
            {signedIn && (
              <li>
                <button type="button" onClick={() => (close(), onLogout())} className={`flex min-h-12 w-full items-center text-lg text-red-700 ${focus}`}>
                  লগ আউট
                </button>
              </li>
            )}
          </ul>

          <div className="mt-5 grid gap-3 px-1">
            <Link to="/user/add-product" className="flex h-[3.25rem] items-center justify-center rounded-full bg-amber-400 text-lg font-semibold text-stone-900 active:bg-amber-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900">
              বই বিক্রি করো
            </Link>
            {!signedIn && (
              <Link to="/login" className={`flex h-[3.25rem] items-center justify-center rounded-full border border-stone-300 text-lg font-semibold text-stone-900 active:bg-stone-100 ${focus}`}>
                লগইন
              </Link>
            )}
          </div>
        </Sheet>
      )}
    </>
  );
};

const Groups = ({ section, pathname }: { section: MenuSection; pathname: string }) => (
  <div className="pb-3">
    {section.groups.map((g) => (
      <div key={g.title} className="mt-3 first:mt-0">
        <h3 className="px-1 pb-1 text-base text-stone-600">{g.title}</h3>
        <ul>
          {g.links.map((l) => (
            <li key={l.link}>
              <Link
                to={l.link}
                aria-current={pathname === l.link ? "page" : undefined}
                className={`flex min-h-[3.25rem] items-center gap-3.5 rounded-xl px-1 py-1.5 active:bg-stone-100 ${focus}`}
              >
                <l.icon size={22} strokeWidth={1.75} aria-hidden="true" className="flex-shrink-0 text-stone-700" />
                <span className="min-w-0">
                  <span className="block text-[1.0625rem] leading-snug text-stone-900">{l.name}</span>
                  {l.text && <span className="block text-[0.9375rem] leading-snug text-stone-600">{l.text}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    ))}
  </div>
);

interface TabProps {
  icon: LucideIcon;
  label: string;
  active: boolean;
  to?: string;
  open?: boolean;
  onClick?: () => void;
}

const Tab = ({ icon: Icon, label, active, to, open, onClick }: TabProps) => {
  const on = active || open;
  const className = `relative flex h-16 min-w-0 flex-col items-center justify-center gap-1 text-[0.8125rem] active:bg-stone-100 ${on ? "font-semibold text-stone-900" : "text-stone-600"} ${focus}`;
  const inside = (
    <>
      {on && <span aria-hidden="true" className="absolute inset-x-5 -top-px h-0.5 bg-amber-500" />}
      <Icon size={22} strokeWidth={on ? 2.25 : 1.75} aria-hidden="true" />
      {label}
    </>
  );
  return to ? (
    <Link to={to} aria-current={active ? "page" : undefined} className={className}>
      {inside}
    </Link>
  ) : (
    <button type="button" aria-haspopup="dialog" aria-expanded={!!open} onClick={onClick} className={className}>
      {inside}
    </button>
  );
};

// A native dialog: it keeps focus inside, and Escape or the phone's Back closes it.
const Sheet = ({ title, onClose, full, children }: { title: string; onClose: () => void; full?: boolean; children: ReactNode }) => {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    const page = document.documentElement;
    dialog?.showModal();
    page.style.overflowY = "hidden";
    // Turning a tablet sideways brings the desktop menu, so the sheet goes.
    const wide = window.matchMedia("(min-width: 1024px)");
    const onWide = () => wide.matches && dialog?.close();
    wide.addEventListener("change", onWide);
    return () => {
      page.style.overflowY = "";
      wide.removeEventListener("change", onWide);
    };
  }, []);

  const onClick = (e: MouseEvent<HTMLDialogElement>) => {
    const target = e.target as Element;
    // The dark area around the sheet, or any link inside it.
    if (target === ref.current || target.closest("a")) onClose();
  };

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={onClick}
      className={`gb-sheet m-0 w-full max-w-none overflow-y-auto overscroll-contain bg-white p-0 font-sans text-stone-900 backdrop:bg-black/40 ${
        full ? "h-dvh max-h-none" : "mt-auto max-h-[85dvh] rounded-t-3xl"
      }`}
    >
      <div className="mx-auto max-w-xl px-4" style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}>
        <div className="sticky top-0 z-10 -mr-2 flex h-16 items-center justify-between bg-white pl-1">
          <h2 className="font-display text-xl font-bold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="বন্ধ করো" className={iconButton}>
            <X size={24} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
};
