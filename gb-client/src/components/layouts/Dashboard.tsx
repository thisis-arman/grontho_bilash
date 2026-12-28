import { Suspense, useEffect, useState } from 'react';
import { DashLang } from '../dashboard/lang';
import Loader from '../ui/Loader';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeftRight, Home, LogOut, Menu, X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../redux/hooks';
import { signOut, selectCurrentUser, TUser } from '../../redux/features/auth/authSlice';
import { adminPaths } from '../../routes/admin.route';
import ThemeToggle from '../../theme/ThemeToggle';
import { usePageMeta } from '../../utils/usePageMeta';
import { userPaths } from '../../routes/user.route';

const LOGO = '/logo-96.png';

// How many destinations fit in the phone tab bar next to "More".
const TAB_BAR_ITEMS = 4;

const TEXT = {
  en: { area: 'Admin', nav: 'Dashboard', other: 'My account', home: 'Go to the site', logout: 'Log out', open: 'Open menu', close: 'Close menu', quick: 'Quick links', more: 'More', you: 'You' },
  bn: { area: 'আমার অ্যাকাউন্ট', nav: 'ড্যাশবোর্ড', other: 'অ্যাডমিন প্যানেল', home: 'হোমে যাও', logout: 'লগআউট', open: 'মেনু খোলো', close: 'মেনু বন্ধ করো', quick: 'দ্রুত যাও', more: 'আরও', you: 'তুমি' },
};

const sideLink = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-xl min-h-11 px-3 py-2.5 text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
    isActive ? 'bg-amber-400 text-stone-950' : 'text-stone-300 hover:bg-white/10 hover:text-white'
  }`;

const quietLink =
  'flex w-full items-center gap-3 rounded-xl min-h-11 px-3 py-2.5 text-base font-medium text-stone-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400';

const Dashboard = () => {
  const user = useAppSelector(selectCurrentUser) as TUser;
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  usePageMeta(pathname.startsWith('/admin') ? 'Admin dashboard' : 'আমার অ্যাকাউন্ট', undefined, undefined, { noindex: true });

  // The section comes from the URL, not the role: an admin can also use the
  // seller pages under /user.
  const isAdminArea = pathname.startsWith('/admin');
  const lang = isAdminArea ? 'en' : 'bn';
  const t = TEXT[lang];
  const isAdmin = user?.role !== 'user';
  const prefix = isAdminArea ? '/admin' : '/user';
  const navPaths = isAdminArea ? adminPaths : userPaths;
  const tabItems = isAdminArea ? navPaths.filter((item) => item.inTabBar) : navPaths.slice(0, TAB_BAR_ITEMS);

  useEffect(() => setDrawerOpen(false), [pathname]);

  const handleLogout = () => {
    dispatch(signOut());
    navigate('/login');
  };

  // Shared by the desktop sidebar and the phone drawer.
  const navigation = (
    <>
      <nav aria-label={t.nav} className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <p className="px-3 pb-2 text-base font-semibold text-stone-400">
          {t.area}
        </p>
        {navPaths.map((item, i) => (
          <div key={item.path}>
            {item.group && item.group !== navPaths[i - 1]?.group && (
              <p className="px-3 pb-1 pt-5 text-sm font-semibold text-stone-400">{item.group}</p>
            )}
            <NavLink to={`${prefix}/${item.path}`} className={sideLink}>
              {item.icon}
              {item.name}
            </NavLink>
          </div>
        ))}
      </nav>

      <div className="space-y-1 border-t border-white/10 px-3 py-3">
        {isAdmin && (
          <Link to={isAdminArea ? '/user/dashboard' : '/admin/dashboard'} className={quietLink}>
            <ArrowLeftRight size={18} aria-hidden="true" />
            {t.other}
          </Link>
        )}
        <Link to="/" className={quietLink}>
          <Home size={18} aria-hidden="true" />
          {t.home}
        </Link>
        <button type="button" onClick={handleLogout} className={`${quietLink} hover:!bg-red-500/15 hover:!text-red-300`}>
          <LogOut size={18} aria-hidden="true" />
          {t.logout}
        </button>

        <div className="mt-2 flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2.5">
          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-amber-400 text-sm font-bold text-stone-950">
            {user?.name?.charAt(0)?.toUpperCase() || 'U'}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-base font-semibold text-white">{user?.name || t.you}</span>
            <span className="block truncate text-sm text-stone-300">{user?.email}</span>
          </span>
        </div>
      </div>
    </>
  );

  const brand = (
    <Link to="/" className="flex items-center gap-2.5">
      <img src={LOGO} alt="" className="h-8 w-8 object-contain" />
      <span className="font-display text-lg font-bold text-white">
        গ্রন্থ<span className="text-amber-400">বিলাস</span>
      </span>
    </Link>
  );

  return (
    <DashLang.Provider value={lang}>
    <div className="min-h-screen bg-stone-50 font-sans text-stone-900">
      {/* Desktop sidebar */}
      <aside className="scheme-fixed fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-white/10 bg-stone-950 lg:flex">
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          {brand}
          <ThemeToggle className="text-stone-300 hover:bg-white/10 hover:text-white" />
        </div>
        {navigation}
      </aside>

      {/* Phone / tablet top bar */}
      <header className="scheme-fixed sticky top-0 z-40 flex h-14 items-center justify-between bg-stone-950 px-4 lg:hidden">
        {brand}
        <div className="flex items-center gap-1">
        <ThemeToggle className="text-stone-300 hover:bg-white/10 hover:text-white" />
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label={t.open}
          aria-expanded={drawerOpen}
          className="flex h-11 w-11 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          <Menu size={22} aria-hidden="true" />
        </button>
        </div>
      </header>

      {/* Phone / tablet drawer */}
      <div
        className={`fixed inset-0 z-50 lg:hidden ${drawerOpen ? '' : 'pointer-events-none'}`}
        aria-hidden={!drawerOpen}
      >
        <div
          onClick={() => setDrawerOpen(false)}
          className={`absolute inset-0 bg-black/60 transition-opacity duration-200 ${drawerOpen ? 'opacity-100' : 'opacity-0'}`}
        />
        <aside
          className={`scheme-fixed absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-stone-950 shadow-2xl transition-transform duration-200 ease-out ${
            drawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
          // Keeps hidden links out of the tab order while the drawer is closed.
          {...(drawerOpen ? {} : { inert: '' })}
        >
          <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
            {brand}
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label={t.close}
              className="flex h-11 w-11 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/10"
            >
              <X size={22} aria-hidden="true" />
            </button>
          </div>
          {navigation}
        </aside>
      </div>

      <main className="pb-24 lg:pb-10 lg:pl-64">
        <div className={`mx-auto ${isAdminArea ? 'max-w-screen-2xl' : 'max-w-6xl'} px-4 py-6 sm:px-6 lg:px-8 lg:py-8`}>
          {/* Pages are lazy-loaded; keep the shell on screen while one arrives. */}
          <Suspense
            fallback={<Loader size="section" delay={200} />}
          >
            <Outlet />
          </Suspense>
        </div>
      </main>

      {/* Phone / tablet tab bar */}
      <nav
        aria-label={t.quick}
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-stone-200 bg-white lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {tabItems.map((item) => (
          <NavLink
            key={item.path}
            to={`${prefix}/${item.path}`}
            className={({ isActive }) =>
              `flex min-h-[56px] min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-[13px] font-semibold transition-colors ${
                isActive ? 'bg-amber-100 text-stone-950' : 'text-stone-600'
              }`
            }
          >
            {item.icon}
            <span className="w-full truncate text-center">{item.shortName ?? item.name}</span>
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex min-h-[56px] min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-[13px] font-semibold text-stone-600"
        >
          <Menu size={18} aria-hidden="true" />
          {t.more}
        </button>
      </nav>
    </div>
    </DashLang.Provider>
  );
};

export default Dashboard;
