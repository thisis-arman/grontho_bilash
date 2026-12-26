import { Suspense, useEffect, useRef } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import Loader from "../../components/ui/Loader";
import { chip, container } from "../../components/ui/page";
import { TOOLS } from "./toolsList";

const tab = ({ isActive }: { isActive: boolean }) => chip(isActive);

// Wraps every tool page with the same background. A tool page also gets a row
// of links for jumping to another tool; the list page is that list already.
const ToolsLayout = () => {
  const { pathname } = useLocation();
  const onList = pathname.replace(/\/+$/, "") === "/tools";
  const row = useRef<HTMLDivElement>(null);

  // On a phone the row slides sideways: bring the open tool into view.
  useEffect(() => {
    const active = row.current?.querySelector<HTMLElement>("[aria-current=page]");
    if (row.current && active) row.current.scrollLeft = active.offsetLeft - (row.current.clientWidth - active.offsetWidth) / 2;
  }, [pathname]);

  return (
    <div className="min-h-screen bg-stone-50 font-sans">
      {!onList && (
        <nav aria-label="টুলস" className="border-b border-stone-200">
          <div ref={row} className={`${container} relative flex gap-2 overflow-x-auto py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}>
            <NavLink to="/tools" end className={tab}>
              সব টুলস
            </NavLink>
            {TOOLS.map((tool) => (
              <NavLink key={tool.path} to={tool.path} className={tab}>
                {tool.shortTitle}
              </NavLink>
            ))}
          </div>
        </nav>
      )}

      <div className={`${container} pb-20 pt-8 sm:pt-12`}>
        <Suspense fallback={<Loader size="section" delay={250} />}>
          <Outlet />
        </Suspense>
      </div>
    </div>
  );
};

export default ToolsLayout;
