import { Mail, Phone } from "lucide-react";
import { Link } from "react-router-dom";
import { InfoPage } from "../../components/info/InfoPage";
import { focus, sectionTitle, textLink } from "../../components/ui/page";
import WhatsAppButton, { SUPPORT_PHONE_DISPLAY, SUPPORT_PHONE_TEL, whatsappLink } from "../../components/WhatsAppButton";
import { SITE_URL, staticMeta, usePageMeta } from "../../utils/usePageMeta";

const EMAIL = "gronthobilashbd@gmail.com";

// Each topic opens WhatsApp with a message already started, so support
// knows straight away what the chat is about.
const topics: { title: string; desc: string; message: string }[] = [
  {
    title: "অর্ডার কোথায় আছে",
    desc: "অর্ডার আইডিটা লিখে দিয়ো। \"আমার অর্ডার\" পেজে পাবে।",
    message: "আসসালামু আলাইকুম, আমার অর্ডারের ব্যাপারে জানতে চাই। অর্ডার আইডি: ",
  },
  {
    title: "বিকাশের টাকা নিয়ে সমস্যা",
    desc: "ট্রানজেকশন আইডিটা হাতের কাছে রাখো।",
    message: "আসসালামু আলাইকুম, পেমেন্ট নিয়ে সাহায্য দরকার। ট্রানজেকশন আইডি: ",
  },
  {
    title: "ভুল বই বা খারাপ কন্ডিশন",
    desc: "বইয়ের একটা ছবি পাঠিয়ো।",
    message: "আসসালামু আলাইকুম, যে বই পেয়েছি সেটা নিয়ে সমস্যা। অর্ডার আইডি: ",
  },
  {
    title: "ঠিকানা বদলানো বা ডেলিভারিতে দেরি",
    desc: "অর্ডার আইডি আর নতুন ঠিকানা দাও।",
    message: "আসসালামু আলাইকুম, ডেলিভারি নিয়ে একটা প্রশ্ন আছে। অর্ডার আইডি: ",
  },
  {
    title: "বই বিক্রি করতে সাহায্য",
    desc: "দাম কত রাখবে, ছবি কীভাবে দেবে, যা খুশি জিজ্ঞেস করো।",
    message: "আসসালামু আলাইকুম, বই বিক্রি নিয়ে সাহায্য দরকার।",
  },
  {
    title: "লগইন হচ্ছে না",
    desc: "যে ইমেইল দিয়ে অ্যাকাউন্ট খুলেছ সেটা লেখো। পাসওয়ার্ড কাউকে দিয়ো না, আমাদেরও না।",
    message: "আসসালামু আলাইকুম, আমার অ্যাকাউন্টে লগইন করতে পারছি না।",
  },
];

const row = `flex min-h-12 items-center gap-3 rounded text-lg font-semibold text-stone-900 hover:underline ${focus}`;

const ContactUs = () => {
  usePageMeta(...staticMeta("/contact"), undefined, {
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "ContactPage",
      url: `${SITE_URL}/contact`,
      name: "গ্রন্থবিলাস – যোগাযোগ",
      inLanguage: "bn",
      about: { "@id": `${SITE_URL}/#organization` },
    },
  });

  return (
    <InfoPage title="কোনো সমস্যা? বলো আমাদের" intro="WhatsApp-এ লিখলে সবচেয়ে তাড়াতাড়ি উত্তর পাবে।">
      <div className="mt-6">
        <WhatsAppButton>WhatsApp-এ লেখো</WhatsAppButton>
        <div className="mt-5">
          <a href={`tel:${SUPPORT_PHONE_TEL}`} className={row}>
            <Phone size={20} aria-hidden="true" className="flex-shrink-0 text-stone-500" /> {SUPPORT_PHONE_DISPLAY}
          </a>
          <a href={`mailto:${EMAIL}`} className={`${row} break-all`}>
            <Mail size={20} aria-hidden="true" className="flex-shrink-0 text-stone-500" /> {EMAIL}
          </a>
        </div>
      </div>

      <section className="mt-10">
        <h2 className={sectionTitle}>কী নিয়ে সমস্যা?</h2>
        <p className="mt-1 text-base text-stone-600">একটায় চাপ দাও, WhatsApp-এ মেসেজ অর্ধেক লেখাই থাকবে।</p>
        <ul className="mt-4 grid gap-x-10 border-t border-stone-200 sm:grid-cols-2">
          {topics.map(({ title, desc, message }) => (
            <li key={title} className="border-b border-stone-200">
              <a href={whatsappLink(message)} target="_blank" rel="noopener noreferrer" className={`group block rounded py-4 ${focus}`}>
                <span className="block text-lg font-bold text-stone-900 decoration-[#25D366] decoration-2 underline-offset-4 group-hover:underline">{title}</span>
                <span className="block text-base leading-relaxed text-stone-600">{desc}</span>
              </a>
            </li>
          ))}
        </ul>
        <Link to="/faq" className={`${textLink} mt-4`}>
          সবাই যা জিজ্ঞেস করে, দেখো
        </Link>
      </section>
    </InfoPage>
  );
};

export default ContactUs;
