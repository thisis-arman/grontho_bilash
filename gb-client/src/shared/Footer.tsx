import { Link } from "react-router-dom";
import { whatsappLink } from "../components/WhatsAppButton";
import { bnNumber } from "../i18n/labels";

const footerNavs = [
  {
    label: "বই",
    items: [
      { to: "/books", name: "সব বই" },
      { to: "/books?type=Digital", name: "নোট ও PDF" },
      { to: "/book-requests", name: "বই চাই" },
      { to: "/user/add-product", name: "বই বিক্রি করো" },
      { to: "/bookshelf", name: "আমার বুকশেলফ" },
    ],
  },
  {
    label: "পড়াশোনা",
    items: [
      { to: "/notices", name: "নোটিশ" },
      { to: "/suggestions", name: "সাজেশন" },
      { to: "/courses", name: "সিলেবাস ও কোর্স" },
      { to: "/jobs", name: "চাকরির সার্কুলার" },
      { to: "/tools", name: "টুলস" },
    ],
  },
  {
    label: "গ্রন্থবিলাস",
    items: [
      { to: "/about", name: "আমরা কারা" },
      { to: "/blogs", name: "ব্লগ" },
      { to: "/careers", name: "ক্যারিয়ার" },
      { to: "/contact", name: "যোগাযোগ" },
      { to: "/faq", name: "যা যা জানতে চাও (FAQ)" },
    ],
  },
];

const policies = [
  { to: "/terms", name: "শর্তাবলি" },
  { to: "/privacy", name: "প্রাইভেসি" },
  { to: "/license", name: "লাইসেন্স" },
];

const link = "inline-flex min-h-10 items-center rounded text-base text-stone-600 transition-colors hover:text-stone-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500";

const Footer = () => (
  <footer className="gb-cv border-t border-stone-200 bg-white font-sans print:hidden">
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
      <div className="grid gap-x-8 gap-y-10 py-14 sm:py-16 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,3fr)]">
        <div>
          <Link to="/" className="inline-flex items-center gap-2.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500">
            <img src="/logo-96.png" alt="" width={36} height={36} loading="lazy" />
            <span className="font-display text-2xl font-bold text-stone-900">গ্রন্থবিলাস</span>
          </Link>
          <p className="mt-4 max-w-xs text-base leading-relaxed text-stone-600">পুরনো বই, নোটিশ, সাজেশন আর চাকরির খবর। পড়াশোনায় যা যা লাগে, এক জায়গায়।</p>
          <ul className="mt-4">
            <li>
              <a href="mailto:gronthobilashbd@gmail.com" className={link}>gronthobilashbd@gmail.com</a>
            </li>
            <li>
              <a href="tel:+8801883350118" className={link}>+8801883350118</a>
            </li>
            <li>
              <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className={link}>WhatsApp-এ মেসেজ দাও</a>
            </li>
          </ul>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3">
          {footerNavs.map((nav) => (
            <div key={nav.label} className="min-w-0">
              <h2 className="text-base font-semibold text-stone-900">{nav.label}</h2>
              <ul className="mt-2">
                {nav.items.map((item) => (
                  <li key={item.to}>
                    <Link to={item.to} className={link}>{item.name}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-stone-200 py-5 text-stone-600">
        <p>
          © {bnNumber(new Date().getFullYear())} গ্রন্থবিলাস, ঢাকা। বানিয়েছে{" "}
          <a href="https://meetarman.vercel.app/" target="_blank" rel="noopener noreferrer" className={link}>Arman</a>
        </p>
        <ul className="flex flex-wrap gap-x-6">
          {policies.map((p) => (
            <li key={p.to}>
              <Link to={p.to} className={link}>{p.name}</Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  </footer>
);

export default Footer;
