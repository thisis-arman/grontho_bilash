/* Hallmark · component: mobile nav · genre: editorial · theme: brand · v2.0.0 */
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { BookOpen, BriefcaseBusiness, Home, LayoutDashboard, LogIn, LogOut, Menu, Moon, Package, ShoppingCart, Sun, User, X, GraduationCap, type LucideIcon } from "lucide-react";
import { TOOLS } from "../pages/tools/toolsList";
import { useTheme } from "../theme/ThemeProvider";
import { STUDY, TUITIONS, WANTED } from "./menu";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-500";
const under = (pathname: string, link: string) => pathname === link || pathname.startsWith(`${link}/`);

interface Props {
  signedIn: boolean;
  dashboard: string;
  profile: string;
  bagCount: number;
  onLogout: () => void;
}

type SheetName = "study" | "menu";

export const MobileNav = ({ signedIn, dashboard, profile, bagCount, onLogout }: Props) => {
  const { pathname } = useLocation();
  const { theme, toggleTheme } = useTheme();
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const close = () => setSheet(null);

  useEffect(close, [pathname]);

  const isStudy = STUDY.some((s) => under(pathname, s.link.split("?")[0]));
  const inMenu = under(pathname, "/tools") || under(pathname, TUITIONS.link) || under(pathname, WANTED.link);
  // The book page has its own bottom bar with the price and the buy button.
  const hasOwnBar = pathname.startsWith("/products/");

  return (
    <>
      <div className="flex h-14 items-center justify-between border-b border-stone-200 bg-white pl-4 pr-2 lg:hidden print:hidden">
        <Link to="/" className={`flex h-11 items-center gap-2 rounded-lg ${focus}`}>
          <img src="/logo-96.png" width={28} height={28} alt="" className="h-7 w-auto object-contain" />
          <span className="text-lg font-bold text-stone-900">
            গ্রন্থ<span className="text-yellow-500">বিলাস</span>
          </span>
        </Link>
        <div className="flex items-center gap-1">
          <Link
            to="/user/add-product"
            className={`flex h-11 items-center rounded-lg px-3 text-sm font-semibold text-stone-900 active:bg-stone-100 ${focus}`}
          >
            বিক্রি করো
          </Link>
          <Link
            to="/cart"
            aria-label={bagCount ? `কার্ট, ${bagCount}টি বই` : "কার্ট"}
            className={`relative flex h-11 w-11 items-center justify-center rounded-lg text-stone-700 active:bg-stone-100 ${focus}`}
          >
            <ShoppingCart size={22} aria-hidden="true" />
            {bagCount > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-bold text-white">
                {bagCount}
              </span>
            )}
          </Link>
        </div>
      </div>

      {!hasOwnBar && (
        <nav
          aria-label="মূল মেনু"
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-stone-200 bg-white lg:hidden print:hidden"
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          <Tab icon={Home} label="হোম" to="/" active={pathname === "/"} />
          <Tab icon={BookOpen} label="বই" to="/books" active={under(pathname, "/books")} />
          <Tab icon={GraduationCap} label="পড়াশোনা" active={isStudy} open={sheet === "study"} onClick={() => setSheet("study")} />
          <Tab icon={BriefcaseBusiness} label="চাকরি" to="/jobs" active={under(pathname, "/jobs")} />
          <Tab icon={Menu} label="মেনু" active={inMenu} open={sheet === "menu"} onClick={() => setSheet("menu")} />
        </nav>
      )}

      {sheet === "study" && (
        <Sheet title="পড়াশোনা" onClose={close}>
          <ul className="grid grid-cols-2 gap-x-2">
            {STUDY.map((s) => (
              <Row key={s.link} icon={s.icon} label={s.name} to={s.link} current={pathname === s.link} />
            ))}
          </ul>
        </Sheet>
      )}

      {sheet === "menu" && (
        <Sheet title="মেনু" onClose={close}>
          {!signedIn && (
            <Link
              to="/login"
              className={`mb-2 flex h-12 items-center justify-center gap-2 rounded-xl bg-amber-400 text-base font-semibold text-stone-900 active:bg-amber-500 ${focus}`}
            >
              <LogIn size={18} aria-hidden="true" /> লগইন
            </Link>
          )}
          <ul className="grid grid-cols-2 gap-x-2">
            {signedIn && (
              <>
                <Row icon={LayoutDashboard} label={dashboard.startsWith("/user") ? "আমার বোর্ড" : "ড্যাশবোর্ড"} to={dashboard} />
                <Row icon={Package} label="আমার অর্ডার" to="/user/my-orders" />
                <Row icon={User} label="প্রোফাইল" to={profile} />
              </>
            )}
            <Row icon={WANTED.icon} label={WANTED.name} to={WANTED.link} current={under(pathname, WANTED.link)} />
            <Row icon={TUITIONS.icon} label={TUITIONS.name} to={TUITIONS.link} current={under(pathname, TUITIONS.link)} />
            <Row icon={theme === "dark" ? Sun : Moon} label={theme === "dark" ? "লাইট মোড" : "ডার্ক মোড"} onClick={toggleTheme} />
            {signedIn && <Row icon={LogOut} label="লগ আউট" onClick={onLogout} />}
          </ul>
          <h3 className="mb-1 mt-3 border-t border-stone-200 px-2 pt-4 text-base font-bold text-stone-900">
            <Link to="/tools" className={`rounded ${focus}`}>টুলস</Link>
          </h3>
          <ul className="grid grid-cols-2 gap-x-2">
            {TOOLS.map((t) => (
              <Row key={t.path} icon={t.icon} label={t.title} to={t.path} current={pathname === t.path} />
            ))}
          </ul>
        </Sheet>
      )}
    </>
  );
};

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
  const className = `flex h-16 min-w-0 flex-col items-center justify-center gap-0.5 text-xs ${on ? "font-semibold text-stone-900" : "text-stone-600"} active:bg-stone-100 ${focus}`;
  const inside = (
    <>
      <span className={`flex h-7 w-12 items-center justify-center rounded-full ${on ? "bg-amber-400 text-stone-900" : ""}`}>
        <Icon size={20} aria-hidden="true" />
      </span>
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

interface RowProps {
  icon: LucideIcon;
  label: string;
  to?: string;
  current?: boolean;
  onClick?: () => void;
}

const Row = ({ icon: Icon, label, to, current, onClick }: RowProps) => {
  const className = `flex min-h-[52px] w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left text-base leading-snug text-stone-900 active:bg-stone-100 ${current ? "bg-stone-100 font-semibold" : ""} ${focus}`;
  const inside = (
    <>
      <Icon size={20} aria-hidden="true" className="flex-shrink-0 text-stone-600" />
      <span className="min-w-0">{label}</span>
    </>
  );
  return (
    <li className="min-w-0">
      {to ? (
        <Link to={to} aria-current={current ? "page" : undefined} className={className}>
          {inside}
        </Link>
      ) : (
        <button type="button" onClick={onClick} className={className}>
          {inside}
        </button>
      )}
    </li>
  );
};

// A native dialog: it keeps focus inside, and Escape or the phone's Back closes it.
const Sheet = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => {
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
      className="gb-sheet m-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-2xl bg-white p-0 text-stone-900 backdrop:bg-black/50"
    >
      <div className="mx-auto max-w-xl px-3 pb-4" style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}>
        <div className="sticky top-0 z-10 flex h-14 items-center justify-between bg-white pl-2">
          <h2 className="text-lg font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করো"
            className={`flex h-11 w-11 items-center justify-center rounded-lg text-stone-700 active:bg-stone-100 ${focus}`}
          >
            <X size={22} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
};
