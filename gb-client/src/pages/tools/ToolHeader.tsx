import { useLocation } from "react-router-dom";
import { pageTitle } from "../../components/ui/page";
import { staticMeta, usePageMeta } from "../../utils/usePageMeta";

const ToolHeader = ({ title, desc }: { title: string; desc: string }) => {
  // Every tool has its search title in src/seo/pages.json, under its address.
  const { pathname } = useLocation();
  usePageMeta(...staticMeta(pathname.replace(/\/+$/, "") as Parameters<typeof staticMeta>[0]));
  return (
    <header className="mb-6 sm:mb-8">
      <h1 className={pageTitle}>{title}</h1>
      <p className="mt-2 max-w-2xl text-lg leading-relaxed text-stone-600">{desc}</p>
    </header>
  );
};

export default ToolHeader;
