import { Suspense } from "react";
import Loader from "../ui/Loader";
import { Outlet, useLocation } from "react-router-dom";
import Footer from "../../shared/Footer";
import { Nav } from "../../shared/Navbar";
import ScrollToTop from "../../utils/ScrollToTop";
import { useCanonicalUrl } from "../../utils/usePageMeta";
import InstallBanner from "../../pwa/InstallBanner";

const MainLayout = () => {
    useCanonicalUrl();
    // Shows around the floating header, so it matches the page below.
    const page = useLocation().pathname === "/" ? "bg-white" : "bg-stone-50";
    return (
        // Room for the phone tab bar, so it never covers the end of a page.
        <div className={`${page} pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0 print:pb-0`}>
            <Nav />
            <ScrollToTop />
            <div>
                {/* Pages are loaded on demand (see routes/route.tsx). */}
                <Suspense fallback={<Loader delay={250} />}>
                    <Outlet />
                </Suspense>
            </div>
            <Footer />
            <InstallBanner />
        </div>
    );
};

export default MainLayout;
