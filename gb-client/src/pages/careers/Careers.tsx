import { InfoPage } from "../../components/info/InfoPage";
import { focus } from "../../components/ui/page";

const EMAIL = "gronthobilashbd@gmail.com";

const roles = [
  {
    title: "ফ্রন্টএন্ড ডেভেলপার",
    facts: "ফুল-টাইম, রিমোট বা ঢাকা",
    desc: "এই ওয়েবসাইটটা আরও সহজ আর সুন্দর করার কাজ।",
    subject: "Frontend developer application",
  },
  {
    title: "কনটেন্ট রাইটার",
    facts: "পার্ট-টাইম, রিমোট, সময় নিজের মতো",
    desc: "বই, পরীক্ষা আর পড়াশোনা নিয়ে সহজ বাংলায় লেখার কাজ।",
    subject: "Content writer application",
  },
];

const Careers = () => (
  <InfoPage title="আমাদের সাথে কাজ করবে?" intro="ইমেইলে সিভি পাঠাও, সাথে আগে করা কোনো কাজ থাকলে তার লিংক।">
    <ul className="mt-8 max-w-3xl border-t border-stone-200">
      {roles.map(({ title, facts, desc, subject }) => (
        <li key={title} className="border-b border-stone-200 py-6">
          <h2 className="font-display text-2xl font-bold text-stone-900">{title}</h2>
          <p className="mt-1 text-base font-semibold text-stone-700">{facts}</p>
          <p className="mt-1 text-base text-stone-600">{desc}</p>
          <a
            href={`mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`}
            className={`mt-4 inline-flex min-h-12 items-center rounded-xl bg-amber-400 px-5 text-base font-bold text-stone-950 hover:bg-amber-300 ${focus}`}
          >
            ইমেইলে আবেদন করো
          </a>
        </li>
      ))}
    </ul>
    <p className="mt-6 text-base text-stone-600">অন্য কাজ পারো? {EMAIL} ঠিকানায় জানাও।</p>
  </InfoPage>
);

export default Careers;
