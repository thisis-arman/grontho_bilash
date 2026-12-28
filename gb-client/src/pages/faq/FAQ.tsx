import { InfoPage, Question, Questions, questionsJsonLd } from "../../components/info/InfoPage";
import { sectionTitle } from "../../components/ui/page";
import WhatsAppButton, { SUPPORT_PHONE_DISPLAY } from "../../components/WhatsAppButton";
import { staticMeta, usePageMeta } from "../../utils/usePageMeta";

const groups: { title: string; items: Question[] }[] = [
  {
    title: "বই কেনা",
    items: [
      {
        q: "ডেলিভারি চার্জ কত?",
        a: "বিক্রেতা তোমার জেলার হলে ৭০ টাকা, অন্য জেলার হলে ১৩০ টাকা। দুজন বিক্রেতার বই নিলে পার্সেল দুইটা, তাই চার্জও দুইবার। ডিজিটাল বই বা নোটে কোনো ডেলিভারি চার্জ নেই।",
      },
      {
        q: "টাকা কীভাবে দেব?",
        a: "ক্যাশ অন ডেলিভারি নিলে বইয়ের দাম দেবে বই হাতে পেয়ে, তবে ডেলিভারি চার্জটা অর্ডারের সময় বিকাশে পাঠাতে হয়। চাইলে পুরো টাকাও বিকাশে দিতে পারো।",
      },
      {
        q: "ডিজিটাল বই কিনলে কোথায় পড়ব?",
        a: "বিকাশের টাকা আমরা মিলিয়ে দেখলেই বইটা তোমার \"আমার লাইব্রেরি\"-তে খুলে যাবে। ফোন বা কম্পিউটার, যেখান থেকে লগইন করবে সেখানেই পড়তে পারবে।",
      },
      {
        q: "অর্ডার বাতিল করা যায়?",
        a: "অর্ডার কনফার্ম হওয়ার আগে \"আমার অর্ডার\" পেজ থেকে নিজেই বাতিল করতে পারবে। কনফার্ম হয়ে গেলে আমাদের WhatsApp-এ জানাও।",
      },
    ],
  },
  {
    title: "বই বিক্রি",
    items: [
      {
        q: "আমার পুরনো বই বিক্রি করতে পারব?",
        a: "হ্যাঁ। অ্যাকাউন্ট খুলে বইয়ের ছবি, কন্ডিশন আর দাম দাও, ব্যস। কেউ অর্ডার করলে \"আমার বিক্রি\" পেজে দেখতে পাবে।",
        links: [{ to: "/user/add-product", label: "বই বিক্রি করো" }],
      },
      {
        q: "বিক্রি হলে বই কে পাঠাবে?",
        a: "তুমি নিজে। বইটা ভালো করে প্যাক করে কুরিয়ারে দিয়ে দেবে। অর্ডার কনফার্ম হলে তোমাকে ইমেইল করব। ক্রেতার নাম, ফোন আর ঠিকানা পাবে \"আমার বিক্রি\" পেজে। পোস্ট করার সময় শুধু \"হাতে হাতে\" টিক দিলে ক্রেতা এসে নিয়ে যাবে।",
      },
      { q: "বই পোস্ট করতে টাকা লাগে?", a: "না, কোনো টাকা লাগে না।" },
    ],
  },
  {
    title: "অ্যাকাউন্ট",
    items: [
      {
        q: "অ্যাকাউন্ট খুলব কীভাবে?",
        a: "তোমার ইমেইল দাও, আমরা একটা ৬ সংখ্যার কোড পাঠাব। কোডটা বসিয়ে নাম, ফোন নম্বর আর পাসওয়ার্ড দিলেই হয়ে গেল।",
        links: [{ to: "/signup", label: "অ্যাকাউন্ট খোলো" }],
      },
      {
        q: "পাসওয়ার্ড ভুলে গেছি, কী করব?",
        a: "ইমেইলটা দাও, একটা কোড যাবে। সেই কোড দিয়ে নতুন পাসওয়ার্ড বসাতে পারবে।",
        links: [{ to: "/forgot-password", label: "নতুন পাসওয়ার্ড নাও" }],
      },
    ],
  },
  {
    title: "আরও কিছু",
    items: [
      {
        q: "বই ছাড়া আর কী কী আছে?",
        a: "সাজেশন, নোটিশ, চাকরির সার্কুলার, টিউশনি, CGPA হিসাবের টুলস আর ব্লগ। এগুলো দেখতে টাকা বা অ্যাকাউন্ট কিছুই লাগে না।",
        links: [
          { to: "/suggestions", label: "সাজেশন" },
          { to: "/notices", label: "নোটিশ" },
          { to: "/jobs", label: "চাকরি" },
          { to: "/tuitions", label: "টিউশনি" },
          { to: "/tools", label: "টুলস" },
          { to: "/blogs", label: "ব্লগ" },
        ],
      },
    ],
  },
];

const FAQ = () => {
  usePageMeta(...staticMeta("/faq"), undefined, {
    jsonLd: { "@context": "https://schema.org", ...questionsJsonLd(groups.flatMap((group) => group.items)) },
  });

  return (
    <InfoPage title="যা যা জানতে চাও" intro="কেনা, বেচা, ডেলিভারি আর পেমেন্ট নিয়ে সবাই যা জিজ্ঞেস করে।">
      {groups.map((group) => (
        <section key={group.title} className="mt-10">
          <h2 className={`${sectionTitle} mb-3`}>{group.title}</h2>
          <Questions items={group.items} />
        </section>
      ))}
      <section className="mt-12">
        <h2 className={sectionTitle}>উত্তর পাওনি?</h2>
        <p className="mb-4 mt-1 text-base text-stone-600">WhatsApp-এ লেখো, নম্বর {SUPPORT_PHONE_DISPLAY}।</p>
        <WhatsAppButton />
      </section>
    </InfoPage>
  );
};

export default FAQ;
