"use client";

import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { ShoppingCart, LogOut, LogIn, User } from "lucide-react";

import { Navbar, NavBody, NavItems, NavbarButton } from "../components/ui/resizable-navbar";
import { MobileNav } from "./MobileNav";
import { BOOKS, JOBS, STUDY, TUITIONS, WANTED, type MenuLink } from "./menu";

import { signOut, selectCurrentUser, TUser } from "../redux/features/auth/authSlice";
import { useAppDispatch, useAppSelector } from "../redux/hooks";
import { cartCount } from "../redux/features/cart/cartSlice";
import { TOOLS } from "../pages/tools/toolsList";
import ThemeToggle from "../theme/ThemeToggle";

const toggleClass = "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800";

const withIcon = ({ name, link, icon: Icon }: MenuLink) => ({ name, link, icon: <Icon size={16} /> });

// ─── Public nav links (rendered via the resizable-navbar's NavItems) ───────
const [notices, ...otherStudy] = STUDY;
const publicNav = [
  { name: "হোম", link: "/" },
  { name: BOOKS.name, link: BOOKS.link },
  { name: WANTED.name, link: WANTED.link },
  { name: TUITIONS.name, link: TUITIONS.link },
  { name: "পড়াশোনা", link: "/booklists", children: [notices, JOBS, ...otherStudy].map(withIcon) },
  {
    name: "টুলস",
    link: "/tools",
    children: TOOLS.map((tool) => ({ name: tool.title, link: tool.path, icon: <tool.icon size={16} /> })),
  },
];

export function Nav() {
  const user = useAppSelector(selectCurrentUser) as TUser;
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const bagCount = useAppSelector(cartCount);

  const handleLogout = () => {
    dispatch(signOut());
    navigate("/");
  };

  // Account menu items (desktop only).
  // Admins have their own area; the buying and selling pages live under
  // /user for everyone.
  const dashboardHome = user?.role === "user" ? "/user/dashboard" : "/admin/dashboard";
  const profilePath = user?.role === "user" ? "/user/user-profile" : "/admin/admin-profile";

  const accountLinks = [
    { to: dashboardHome, label: user?.role === "user" ? "আমার বোর্ড" : "ড্যাশবোর্ড" },
    { to: profilePath, label: "প্রোফাইল" },
    { to: "/user/my-orders", label: "আমার অর্ডার" },
  ];

  const CartIcon = () => (
    <Link to="/cart" className="relative p-2 text-neutral-600 hover:text-yellow-500 transition-colors dark:text-neutral-300">
      <ShoppingCart className="w-5 h-5" />
      {bagCount > 0 && (
        <span className="absolute top-0 right-0 flex items-center justify-center w-5 h-5 text-[10px] font-bold text-white bg-red-500 rounded-full border-2 border-white dark:border-neutral-900">
          {bagCount}
        </span>
      )}
    </Link>
  );

  return (
    <div className="sticky top-0 z-50 w-full ">
      <Navbar>
        <NavBody>
          <Link to="/" className="flex items-center gap-2 cursor-pointer">
            <img
              src="/logo-96.png"
              width={32}
              height={32}
              alt="Grontho Bilash"
              className="h-8 w-auto object-contain"
            />
            <span className="font-bold text-xl text-neutral-900 dark:text-neutral-50 tracking-tight">
              গ্রন্থ<span className="text-yellow-500">বিলাস</span>
            </span>
          </Link>

          <NavItems items={publicNav} />

          <div className="flex items-center gap-4">
            <ThemeToggle className={toggleClass} />
            <CartIcon />

            {user ? (
              <>
                <AccountMenu links={accountLinks} onLogout={handleLogout} />
                <NavbarButton href="/user/add-product" variant="primary">
                  বিক্রি করো
                </NavbarButton>
              </>
            ) : (
              <NavbarButton href="/login" variant="primary" className="flex items-center gap-2">
                <LogIn className="w-4 h-4" />
                লগইন
              </NavbarButton>
            )}
          </div>
        </NavBody>
      </Navbar>
      <MobileNav
        signedIn={!!user}
        dashboard={dashboardHome}
        profile={profilePath}
        bagCount={bagCount}
        onLogout={handleLogout}
      />
    </div>
  );
}

export default Nav;
// Small replacement for antd's Dropdown + Avatar, which pulled the whole antd
// library into the first download for one menu.
function AccountMenu({ links, onLogout }: { links: { to: string; label: string }[]; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const itemClass =
    "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-neutral-700 transition hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="অ্যাকাউন্ট মেনু"
        className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-200 text-neutral-600 transition hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 dark:bg-neutral-700 dark:text-neutral-200"
      >
        <User size={16} aria-hidden="true" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-44 rounded-xl border border-neutral-200 bg-white p-1 shadow-lg dark:border-neutral-800 dark:bg-neutral-900"
        >
          {links.map((l) => (
            <Link key={l.to} to={l.to} role="menuitem" className={itemClass}>
              {l.label}
            </Link>
          ))}
          <div className="my-1 h-px bg-neutral-200 dark:bg-neutral-800" />
          <button type="button" role="menuitem" onClick={onLogout} className={`${itemClass} text-red-600 dark:text-red-400`}>
            <LogOut size={14} aria-hidden="true" />
            লগ আউট
          </button>
        </div>
      )}
    </div>
  );
}
