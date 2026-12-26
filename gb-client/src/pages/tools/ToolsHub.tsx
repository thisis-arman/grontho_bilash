import { Link } from "react-router-dom";
import { focus, pageTitle, sectionTitle, textLink } from "../../components/ui/page";
import { staticMeta, usePageMeta } from "../../utils/usePageMeta";
import { TOOLS, TOOL_GROUPS } from "./toolsList";

const ToolsHub = () => {
  usePageMeta(...staticMeta("/tools"));
  return (
    <>
      <header className="mb-10">
        <h1 className={pageTitle}>দরকারি টুলস</h1>
        <p className="mt-2 max-w-2xl text-lg leading-relaxed text-stone-600">
          সব ফ্রি, লগইনও লাগে না। তুমি যা লেখো, তোমার ফোনেই থাকে। আমাদের কাছে আসে না।
        </p>
      </header>

      <div className="space-y-12">
        {TOOL_GROUPS.map((group) => (
          <section key={group.title}>
            <h2 className={sectionTitle}>{group.title}</h2>
            <ul className="mt-3 grid border-t border-stone-200 sm:grid-cols-2 sm:gap-x-10">
              {group.paths.map((path) => {
                const tool = TOOLS.find((t) => t.path === path)!;
                return (
                  <li key={path} className="border-b border-stone-200">
                    <Link to={path} className={`group flex h-full items-start gap-4 rounded-lg py-5 ${focus}`}>
                      <tool.icon size={24} aria-hidden="true" className="mt-1 flex-shrink-0 text-stone-500 transition-colors group-hover:text-stone-900" />
                      <span className="min-w-0">
                        <span className="block font-display text-xl font-bold leading-snug text-stone-900 decoration-amber-500 decoration-2 underline-offset-4 group-hover:underline">
                          {tool.title}
                        </span>
                        <span className="mt-1 block text-base leading-relaxed text-stone-600">{tool.desc}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      <p className="mt-10 text-base text-stone-600">
        পরীক্ষার জন্য কী পড়বে খুঁজছ?{" "}
        <Link to="/suggestions" className={textLink}>
          সাজেশন দেখো
        </Link>
      </p>
    </>
  );
};

export default ToolsHub;
