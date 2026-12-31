import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, LogOut, Search, ShoppingCart, User } from "lucide-react";
import SearchBox from "../components/search/SearchBox";
import { selectCurrentUser, signOut, type TUser } from "../redux/features/auth/authSlice";
import { cartCount } from "../redux/features/cart/cartSlice";
import { useAppDispatch, useAppSelector } from "../redux/hooks";
import ThemeToggle from "../theme/ThemeToggle";
import { MobileNav } from "./MobileNav";
import { isIn, isSection, MENU, type MenuSection } from "./menu";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-500";
const iconButton = `relative inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-stone-700 transition-colors hover:bg-stone-900/5 hover:text-stone-900 ${focus}`;
const container = "mx-auto w-full max-w-6xl px-4 sm:px-6";

export const Logo = ({ className = "" }: { className?: string }) => (
  <Link to="/" className={`flex h-11 flex-shrink-0 items-center gap-2 rounded-lg ${focus} ${className}`}>
    <img src="/logo-96.png" width={30} height={30} alt="" className="h-[30px] w-auto object-contain" />
    <span className="font-display text-[1.375rem] font-bold leading-none text-stone-900">গ্রন্থবিলাস</span>
  </Link>
);

export function Nav() {
  const user = useAppSelector(selectCurrentUser) as TUser | null;
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const bagCount = useAppSelector(cartCount);

  // The open panel: a menu section's id, "search" or "account".
  const [open, setOpen] = useState<string | null>(null);
  const header = useRef<HTMLElement>(null);
  const hoveredAt = useRef(0);
  const leaving = useRef<ReturnType<typeof setTimeout>>();
  const close = () => setOpen(null);

  useEffect(close, [pathname, search]);
  useEffect(() => () => clearTimeout(leaving.current), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(null);
      header.current?.querySelector<HTMLElement>(`[aria-controls="nav-${open}"]`)?.focus();
    };
    const onDown = (e: MouseEvent) => !header.current?.contains(e.target as Node) && setOpen(null);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  const hover = (id: string | null) => {
    clearTimeout(leaving.current);
    // Someone typing a search shouldn't lose it by brushing past the menu.
    if (open === "search" || open === id) return;
    if (id) hoveredAt.current = Date.now();
    setOpen(id);
  };
  const leave = () => {
    clearTimeout(leaving.current);
    if (open !== "search") leaving.current = setTimeout(close, 180);
  };
  // Hovering has usually just opened it, so that first click must not close it.
  const toggle = (id: string) => {
    clearTimeout(leaving.current);
    setOpen((now) => (now === id && Date.now() - hoveredAt.current > 500 ? null : id));
  };

  const handleLogout = () => {
    dispatch(signOut());
    navigate("/");
  };

  // Admins have their own area; the buying and selling pages live under
  // /user for everyone.
  const isUser = user?.role === "user";
  const dashboard = isUser ? "/user/dashboard" : "/admin/dashboard";
  const profile = isUser ? "/user/user-profile" : "/admin/admin-profile";
  const accountLinks = [
    { to: dashboard, label: isUser ? "আমার বোর্ড" : "ড্যাশবোর্ড" },
    { to: "/user/my-orders", label: "আমার অর্ডার" },
    { to: profile, label: "প্রোফাইল" },
  ];

  return (
    <>
      <header
        ref={header}
        onMouseLeave={leave}
        onMouseEnter={() => clearTimeout(leaving.current)}
        onBlur={(e) => e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node) && close()}
        className="pointer-events-none sticky top-0 z-50 hidden pt-3 font-sans lg:block print:hidden"
      >
        <div className={container}>
          <div className="gb-glass pointer-events-auto flex h-16 items-center gap-8 rounded-2xl pl-5 pr-3">
            <Logo />

            <nav aria-label="মূল মেনু" className="flex h-full items-center gap-1">
              {MENU.map((item) => {
                const current = isIn(pathname, item);
                const className = `relative flex h-full items-center gap-1 px-3.5 text-[1.0625rem] transition-colors hover:text-stone-900 ${focus} ${
                  current ? "font-semibold text-stone-900" : "text-stone-700"
                }`;
                const mark = current && <span aria-hidden="true" className="absolute inset-x-3.5 bottom-0 h-0.5 bg-amber-500" />;
                return isSection(item) ? (
                  <button
                    key={item.id}
                    type="button"
                    aria-expanded={open === item.id}
                    aria-controls={`nav-${item.id}`}
                    onMouseEnter={() => hover(item.id)}
                    onClick={() => toggle(item.id)}
                    className={className}
                  >
                    {item.name}
                    <ChevronDown
                      size={16}
                      aria-hidden="true"
                      className={`text-stone-500 transition-transform duration-200 motion-reduce:transition-none ${open === item.id ? "rotate-180" : ""}`}
                    />
                    {mark}
                  </button>
                ) : (
                  <Link key={item.link} to={item.link} aria-current={current ? "page" : undefined} onMouseEnter={() => hover(null)} className={className}>
                    {item.name}
                    {mark}
                  </Link>
                );
              })}
            </nav>

            <div className="ml-auto flex items-center gap-1">
              <button type="button" aria-label="খুঁজো" aria-expanded={open === "search"} aria-controls="nav-search" onClick={() => setOpen(open === "search" ? null : "search")} className={iconButton}>
                <Search size={20} aria-hidden="true" />
              </button>
              <ThemeToggle className="text-stone-700 hover:bg-stone-900/5 hover:text-stone-900" />
              <Link to="/cart" aria-label={bagCount ? `কার্ট, ${bagCount}টি বই` : "কার্ট"} className={iconButton}>
                <ShoppingCart size={20} aria-hidden="true" />
                {bagCount > 0 && <Count n={bagCount} />}
              </Link>
              {user ? (
                  <button type="button" aria-label="অ্যাকাউন্ট" aria-expanded={open === "account"} aria-controls="nav-account" onClick={() => setOpen(open === "account" ? null : "account")} className={iconButton}>
                    <User size={20} aria-hidden="true" />
                  </button>
              ) : (
                <Link
                  to="/login"
                  className={`ml-2 inline-flex h-11 items-center rounded-full bg-stone-900 px-5 text-base font-semibold text-white transition-colors hover:bg-stone-700 ${focus}`}
                >
                  লগইন
                </Link>
              )}
            </div>
          </div>
        </div>

        {user && (
          <Drop id="account" open={open === "account"}>
            <div className="gb-glass gb-panel pointer-events-auto ml-auto w-56 rounded-2xl p-2">
              {accountLinks.map((l) => (
                <Link key={l.to} to={l.to} onClick={close} className={`flex min-h-11 items-center rounded-xl px-3 text-base text-stone-900 hover:bg-stone-900/5 ${focus}`}>
                  {l.label}
                </Link>
              ))}
              <button type="button" onClick={handleLogout} className={`mt-1 flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-base text-red-700 hover:bg-stone-900/5 ${focus}`}>
                <LogOut size={18} aria-hidden="true" /> লগ আউট
              </button>
            </div>
          </Drop>
        )}

        {MENU.filter(isSection).map((s) => (
          <Panel key={s.id} section={s} open={open === s.id} pathname={pathname} onPick={close} />
        ))}

        <Drop id="search" open={open === "search"}>
          {open === "search" && (
            <div className="gb-glass gb-panel pointer-events-auto rounded-2xl px-6 py-8">
              <div className="mx-auto max-w-2xl">
                <SearchBox id="header-search" autoFocus placeholder="বই, সাজেশন বা কোর্সের নাম লেখো" />
              </div>
            </div>
          )}
        </Drop>
      </header>

      <MobileNav signedIn={!!user} accountLinks={accountLinks} bagCount={bagCount} onLogout={handleLogout} />
    </>
  );
}

export const Count = ({ n }: { n: number }) => (
  <span aria-hidden="true" className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1 text-xs font-bold text-stone-900">
    {n}
  </span>
);

// Hangs under the bar and is as wide as the bar, not the window. For a hover
// menu the small gap counts as part of it, so the mouse can cross slowly.
const Drop = ({ id, open, hover, children }: { id: string; open: boolean; hover?: boolean; children: ReactNode }) => (
  <div id={`nav-${id}`} hidden={!open} className="absolute inset-x-0 top-full">
    <div className={container}>
      <div className={`pt-2 ${hover ? "pointer-events-auto" : ""}`}>{children}</div>
    </div>
  </div>
);

// Kept in the page while closed, so search engines still find the links.
const Panel = ({ section, open, pathname, onPick }: { section: MenuSection; open: boolean; pathname: string; onPick: () => void }) => (
  <Drop id={section.id} open={open} hover>
    <div className="gb-glass gb-panel pointer-events-auto overflow-hidden rounded-2xl">
      <div className={`grid gap-x-10 px-8 py-7 ${section.groups.length > 2 ? "grid-cols-3" : "grid-cols-2"}`}>
        {section.groups.map((g) => (
          <div key={g.title} className="-mx-3 min-w-0">
            <h2 className="px-3 text-base text-stone-600">{g.title}</h2>
            <ul className="mt-2">
              {g.links.map((l) => (
                <li key={l.link}>
                  <Link
                    to={l.link}
                    onClick={onPick}
                    aria-current={pathname === l.link ? "page" : undefined}
                    className={`flex items-center gap-4 rounded-xl px-3 transition-colors hover:bg-stone-900/5 ${l.text ? "py-2.5" : "min-h-12 py-2"} ${focus}`}
                  >
                    <l.icon size={22} strokeWidth={1.75} aria-hidden="true" className="flex-shrink-0 text-stone-700" />
                    <span className="min-w-0">
                      <span className="block text-[1.0625rem] font-semibold leading-snug text-stone-900">{l.name}</span>
                      {l.text && <span className="block text-[0.9375rem] leading-snug text-stone-600">{l.text}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {section.all && (
        <div className="border-t border-stone-900/10 px-8">
            <Link to={section.all.link} onClick={onPick} className={`inline-flex min-h-14 items-center rounded text-base font-semibold text-stone-900 hover:underline ${focus}`}>
              {section.all.name}
            </Link>
        </div>
      )}
    </div>
  </Drop>
);

export default Nav;
