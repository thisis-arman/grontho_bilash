import { Link } from "react-router-dom";
import { InfoPage } from "../../components/info/InfoPage";
import { focus, sectionTitle, textLink } from "../../components/ui/page";
import WhatsAppButton from "../../components/WhatsAppButton";
import { SITE_URL, staticMeta, usePageMeta } from "../../utils/usePageMeta";

const offerings: { title: string; desc: string; to: string }[] = [
  { title: "পুরনো আর নতুন বই", desc: "ছবি, কন্ডিশন আর দাম দেখে কেনো। কোন জেলায় আছে সেটাও লেখা থাকে।", to: "/books" },
  { title: "নোট আর PDF", desc: "কিনে সাইটেই পড়ো। ডেলিভারি চার্জ নেই।", to: "/books?type=Digital" },
  { title: "সাজেশন", desc: "পরীক্ষার সাজেশন, ফ্রিতে।", to: "/suggestions" },
  { title: "নোটিশ", desc: "রুটিন, রেজাল্ট, ফরম ফিলাপ আর ভর্তির খবর।", to: "/notices" },
  { title: "চাকরির সার্কুলার", desc: "সরকারি, ব্যাংক, এনজিও আর প্রাইভেট।", to: "/jobs" },
  { title: "টিউশনি", desc: "টিউশনি খোঁজো, বা বাসার জন্য টিউটর।", to: "/tuitions" },
  { title: "সিলেবাস", desc: "অনার্সের কোন ইয়ারে কোন কোর্স।", to: "/courses" },
  { title: "টুলস", desc: "CGPA, ক্লাসের হাজিরা, চাকরির বয়স আর আরও কিছু হিসাব।", to: "/tools" },
];

const Steps = ({ title, steps, to, label }: { title: string; steps: string[]; to: string; label: string }) => (
  <div>
    <h3 className="font-display text-xl font-bold text-stone-900">{title}</h3>
    <ol className="mt-3 list-decimal space-y-2 pl-5 text-base leading-relaxed text-stone-700">
      {steps.map((step) => (
        <li key={step}>{step}</li>
      ))}
    </ol>
    <Link to={to} className={`${textLink} mt-2`}>
      {label}
    </Link>
  </div>
);

const AboutUs = () => {
  usePageMeta(...staticMeta("/about"), undefined, {
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "AboutPage",
      url: `${SITE_URL}/about`,
      name: "গ্রন্থবিলাস সম্পর্কে",
      inLanguage: "bn",
      about: { "@id": `${SITE_URL}/#organization` },
    },
  });

  return (
    <InfoPage
      title="গ্রন্থবিলাস কারা?"
      intro="গ্রন্থবিলাস (Grontho Bilash) বাংলাদেশের শিক্ষার্থীদের জন্য একটা ওয়েবসাইট। এখানে পুরনো বই কেনাবেচা হয়, আর পড়াশোনার দরকারি জিনিসগুলো এক জায়গায় পাওয়া যায়।"
    >
      <section className="mt-10 max-w-3xl">
        <h2 className={sectionTitle}>শুরুটা কেন</h2>
        <div className="mt-3 space-y-4 text-lg leading-relaxed text-stone-700">
          <p>নতুন সেমিস্টার মানেই একগাদা বই কেনা। অথচ একই বই কোনো সিনিয়রের বাসায় পড়ে আছে, পরীক্ষার পর আর খোলাই হয়নি।</p>
          <p>আমরা এই দুজনকে মিলিয়ে দিই। একজন কম দামে বই পায়, আরেকজন কিছু টাকা ফেরত পায়।</p>
          <p>পরে দেখলাম নোটিশ, সাজেশন, সিলেবাস খুঁজতেও সবাইকে দশ জায়গায় ঘুরতে হয়। তাই সেগুলোও এখানে রাখছি।</p>
        </div>
      </section>

      <section className="mt-12">
        <h2 className={sectionTitle}>এখানে কী কী পাবে</h2>
        <ul className="mt-4 grid gap-x-10 border-t border-stone-200 sm:grid-cols-2">
          {offerings.map(({ title, desc, to }) => (
            <li key={to} className="border-b border-stone-200">
              <Link to={to} className={`group block rounded py-4 ${focus}`}>
                <span className="block text-lg font-bold text-stone-900 decoration-amber-500 decoration-2 underline-offset-4 group-hover:underline">{title}</span>
                <span className="block text-base leading-relaxed text-stone-600">{desc}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-12">
        <h2 className={sectionTitle}>কেনাবেচা কীভাবে হয়</h2>
        <div className="mt-5 grid gap-10 md:grid-cols-2">
          <Steps
            title="কিনতে চাইলে"
            steps={[
              "বইয়ের নাম লিখে খোঁজো।",
              "ছবি আর কন্ডিশন দেখে ব্যাগে রাখো।",
              "ঠিকানা দাও। ডেলিভারি চার্জ বিকাশে, বইয়ের দাম বই হাতে পেয়ে।",
            ]}
            to="/books"
            label="বই দেখো"
          />
          <Steps
            title="বেচতে চাইলে"
            steps={["অ্যাকাউন্ট খোলো, টাকা লাগে না।", "বইয়ের ছবি তুলে কন্ডিশন আর দাম লেখো।", "অর্ডার এলে \"আমার বিক্রি\" পেজে দেখতে পাবে।"]}
            to="/user/add-product"
            label="বই বিক্রি করো"
          />
        </div>
      </section>

      <section className="mt-12">
        <h2 className={sectionTitle}>কিছু জানতে চাও?</h2>
        <p className="mb-4 mt-1 text-base text-stone-600">
          WhatsApp-এ মেসেজ দাও, বা আগে{" "}
          <Link to="/faq" className="font-semibold text-stone-900 underline decoration-amber-500 decoration-2 underline-offset-4">
            সবাই যা জিজ্ঞেস করে
          </Link>{" "}
          সেটা দেখে নাও।
        </p>
        <WhatsAppButton />
      </section>
    </InfoPage>
  );
};

export default AboutUs;
