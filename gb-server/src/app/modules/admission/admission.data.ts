import { TAdmissionUnit, TGpaRule, THscGroup, TSubjectNeed } from "./admission.model";

// Session 2026-27, read from the official circulars on 23 December 2026.
// Dhaka: unit guidelines on admission.eis.du.ac.bd. Rajshahi: notice of
// 12-11-2026. Jahangirnagar: circular, sections 1-6. Chittagong: prospectus,
// section 2 and 3 of each unit. GST: joint prospectus, sections 1, 2 and 4, from
// the copy on Netrokona University's site; Patuakhali's notice says the same.

type Row = Omit<TAdmissionUnit, "order" | "session" | "checkedAt" | "status" | "notes" | "departments" | "applyEnd"> & {
  end: string;
  notes?: string[];
  departments?: TAdmissionUnit["departments"];
};

const ALL: THscGroup[] = ["science", "humanities", "business"];
const rule = (groups: THscGroup[], minSsc: number, minHsc: number, minTotal: number, needs?: TSubjectNeed[]): TGpaRule => ({ groups, minSsc, minHsc, minTotal, needs });
const each = (min: number, ...subjects: TSubjectNeed["anyOf"]): TSubjectNeed[] => subjects.map((s) => ({ anyOf: [s], min }));

// ── Dhaka ────────────────────────────────────────────────────────────────

const DU = "ঢাকা বিশ্ববিদ্যালয়";
const du = {
  university: DU,
  hscYears: [2026],
  end: "2026-11-28",
  applyUrl: "https://admission.eis.du.ac.bd/",
  // The guidelines are served by a button on this site, so there is no direct link.
  circularUrl: "https://admission.eis.du.ac.bd/",
};
const duNote = "২০২৫-২৬ শিক্ষাবর্ষে আবেদন করে থাকলে এবার আর আবেদন করা যায় না।";

const dhaka: Row[] = [
  {
    ...du,
    key: "du-science-2026",
    unit: "বিজ্ঞান ইউনিট",
    covers: "বিজ্ঞান, জীববিজ্ঞান, ফার্মেসি, আর্থ সায়েন্স, ইঞ্জিনিয়ারিং ও সংশ্লিষ্ট ইনস্টিটিউট",
    sscYears: [2021, 2022, 2023, 2024],
    exam: "১২ ডিসেম্বর ২০২৬",
    rules: [rule(["science"], 3.5, 3.5, 8), rule(["humanities", "business"], 3, 3, 7.5)],
  },
  {
    ...du,
    key: "du-arts-2026",
    unit: "কলা, আইন ও সামাজিক বিজ্ঞান ইউনিট",
    covers: "কলা, আইন ও সামাজিক বিজ্ঞান অনুষদ এবং সংশ্লিষ্ট ইনস্টিটিউট",
    sscYears: [],
    exam: "১৯ ডিসেম্বর ২০২৬",
    notes: [duNote],
    rules: [rule(["science"], 3.5, 3.5, 8), rule(["humanities", "business"], 3, 3, 7.5)],
  },
  {
    ...du,
    key: "du-business-2026",
    unit: "ব্যবসায় শিক্ষা ইউনিট",
    covers: "বিজনেস স্টাডিজ অনুষদ",
    sscYears: [],
    exam: "২৬ ডিসেম্বর ২০২৬",
    rules: [
      rule(["business"], 3, 3, 7.5),
      rule(["science"], 3.5, 3.5, 8, each(3.5, "math")),
      rule(["humanities"], 3, 3, 7.5, each(3, "economics")),
    ],
  },
  {
    ...du,
    key: "du-fine-art-2026",
    unit: "চারুকলা ইউনিট",
    covers: "চারুকলা অনুষদের ৮টি বিভাগ",
    sscYears: [2021, 2022, 2023, 2024],
    exam: "২২ ডিসেম্বর ২০২৬",
    fee: 1400,
    rules: [rule(ALL, 3, 3, 6.5)],
  },
  {
    ...du,
    key: "du-iba-2026",
    unit: "আইবিএ (BBA)",
    covers: "ব্যবসায় প্রশাসন ইনস্টিটিউট",
    sscYears: [],
    exam: "৫ ডিসেম্বর ২০২৬",
    notes: [duNote],
    rules: [rule(ALL, 3.5, 3.5, 8)],
  },
];

// ── Rajshahi ─────────────────────────────────────────────────────────────

const ru = {
  university: "রাজশাহী বিশ্ববিদ্যালয়",
  sscYears: [],
  hscYears: [2025, 2026],
  end: "2026-11-30",
  applyUrl: "https://admission.ru.ac.bd/",
  circularUrl: "https://admstorage.ru.ac.bd/storage/files/u2h3qHRPTL7pvazKJRwKkar3ZiU7J0nF_1794712872.pdf",
  // The bar depends on the student's own group, whichever unit they choose.
  rules: [rule(["science"], 3.5, 3.5, 7.5), rule(["humanities", "business"], 3, 3, 6.5)],
};
const ruLate = "২০২৬ সালের HSC পুনঃনিরীক্ষণ, পুনঃমূল্যায়ন বা সাপ্লিমেন্টারিতে উত্তীর্ণ হলে ফল প্রকাশের পর ৭ দিনের মধ্যে আবেদন করা যায়।";

const rajshahi: Row[] = [
  { ...ru, key: "ru-a-2026", unit: "A ইউনিট", covers: "কলা, আইন, সামাজিক বিজ্ঞান, চারুকলা ও IER", exam: "২০ ফেব্রুয়ারি ২০২৭", fee: 1320, notes: [ruLate] },
  { ...ru, key: "ru-b-2026", unit: "B ইউনিট", covers: "বিজনেস স্টাডিজ অনুষদ ও আইবিএ", exam: "১২ ফেব্রুয়ারি ২০২৭", fee: 1100, notes: [ruLate] },
  {
    ...ru,
    key: "ru-c-2026",
    unit: "C ইউনিট",
    covers: "বিজ্ঞান, কৃষি, প্রকৌশল, জীববিজ্ঞান, ভূ-বিজ্ঞান, ফিশারীজ ও ভেটেরিনারি",
    exam: "১৩ ফেব্রুয়ারি ২০২৭",
    fee: 1320,
    notes: [ruLate, "মানবিক ও বাণিজ্য শাখা থেকে শুধু ভূগোল ও পরিবেশবিদ্যা, মনোবিজ্ঞান এবং শারীরিক শিক্ষা ও ক্রীড়া বিজ্ঞানে ভর্তি হওয়া যায়।"],
  },
];

// ── Jahangirnagar ────────────────────────────────────────────────────────

const ju = {
  university: "জাহাঙ্গীরনগর বিশ্ববিদ্যালয়",
  sscYears: [2023, 2024],
  hscYears: [2025, 2026],
  end: "2026-12-15",
  exam: "১০ থেকে ২১ জানুয়ারি ২০২৭ (সম্ভাব্য)",
  applyUrl: "https://juadmission.org/",
  circularUrl: "https://juadmission.org/circular/JU_Admission_Circular_2026-27.pdf",
  notes: ["প্রায় সব বিভাগে HSC-র নির্দিষ্ট বিষয়ে আলাদা ন্যূনতম গ্রেড লাগে, সার্কুলারের ৬ নম্বর অংশে আছে।"],
};
const juSplit = [rule(["science"], 3.5, 3.5, 7.5), rule(["humanities", "business"], 3, 3, 6.5)];

const jahangirnagar: Row[] = [
  { ...ju, key: "ju-a-2026", unit: "A ইউনিট", covers: "গাণিতিক ও পদার্থ বিষয়ক অনুষদ এবং IIT", fee: 800, rules: [rule(ALL, 3.5, 3.5, 7.5)] },
  { ...ju, key: "ju-b-2026", unit: "B ইউনিট", covers: "সমাজবিজ্ঞান ও আইন অনুষদ", fee: 800, rules: juSplit },
  {
    ...ju,
    key: "ju-c-2026",
    unit: "C ইউনিট",
    covers: "কলা ও মানবিকী অনুষদ এবং তুলনামূলক সাহিত্য ও সংস্কৃতি ইনস্টিটিউট",
    fee: 800,
    rules: [rule(["science", "business"], 3.5, 3.5, 7.5), rule(["humanities"], 3, 3, 6.5)],
  },
  { ...ju, key: "ju-c1-2026", unit: "C1 ইউনিট", covers: "নাটক ও নাট্যতত্ত্ব এবং চারুকলা", fee: 600, rules: [rule(ALL, 3, 3, 6.5)], notes: ["MCQ ও ব্যবহারিক পরীক্ষায় আলাদাভাবে পাস করতে হয়।"] },
  { ...ju, key: "ju-d-2026", unit: "D ইউনিট", covers: "জীববিজ্ঞান অনুষদ", fee: 800, rules: [rule(ALL, 3.5, 3.5, 8)] },
  { ...ju, key: "ju-e-2026", unit: "E ইউনিট", covers: "বিজনেস স্টাডিজ অনুষদ", fee: 700, rules: juSplit },
  { ...ju, key: "ju-iba-2026", unit: "আইবিএ-জেইউ", covers: "ইনস্টিটিউট অব বিজনেস অ্যাডমিনিস্ট্রেশন", fee: 600, rules: juSplit },
];

// ── Chittagong ───────────────────────────────────────────────────────────

const cu = {
  university: "চট্টগ্রাম বিশ্ববিদ্যালয়",
  sscYears: [2023, 2024],
  hscYears: [2025, 2026],
  end: "2027-01-10",
  fee: 1000,
  applyUrl: "https://admission.cu.ac.bd/",
  circularUrl: "https://cu-admission.sgp1.digitaloceanspaces.com/storage/documents/Admission_Prospectus_2026-2027.pdf",
};
const cuIrregular = "SSC ২০২৪ ও HSC ২০২৬ ছাড়া অন্য সালে পাস করলে অনিয়মিত ধরা হয়, মেধাস্কোর থেকে ৩ নম্বর কাটা যায়।";
const cuPay = "আবেদন ফি দেওয়ার শেষ দিন ১২ জানুয়ারি ২০২৭।";
const cuArts = [rule(["humanities"], 3, 2.5, 6.5), rule(["science", "business"], 3.5, 3, 7)];

const chittagong: Row[] = [
  {
    ...cu,
    key: "cu-a-2026",
    unit: "A ইউনিট",
    covers: "বিজ্ঞান, জীববিজ্ঞান, ইঞ্জিনিয়ারিং এবং মেরিন সায়েন্সেস অ্যান্ড ফিশারিজ",
    exam: "৩০ জানুয়ারি ২০২৭",
    notes: [cuIrregular, cuPay],
    rules: [rule(["science"], 4, 3, 7.5)],
    departments: [
      { name: "কম্পিউটার সায়েন্স (CSE), ইলেকট্রিক্যাল (EEE)", needs: each(4, "math", "physics") },
      { name: "পদার্থবিদ্যা", needs: each(3, "math", "physics") },
      { name: "রসায়ন, ফলিত রসায়ন ও কেমিকৌশল", needs: each(3, "math", "chemistry") },
      { name: "গণিত, পরিসংখ্যান", needs: each(3, "math") },
      { name: "ফরেস্ট্রি, পরিবেশ বিজ্ঞান", needs: each(3, "math", "biology"), note: "চবি মেডিকেল বোর্ডের শারীরিক ফিটনেস পরীক্ষায় উত্তীর্ণ হতে হবে।" },
      { name: "প্রাণরসায়ন, মাইক্রোবায়োলজি, জেনেটিক ইঞ্জিনিয়ারিং", needs: each(3, "math", "chemistry", "biology") },
      { name: "মৃত্তিকা বিজ্ঞান", needs: each(3, "chemistry", "biology") },
      { name: "মেরিন সায়েন্স, ওশানোগ্রাফি, ফিশারিজ", needs: each(3, "math", "biology") },
      {
        name: "ফার্মেসি",
        minSsc: 3.5,
        minHsc: 3.5,
        minTotal: 8,
        needs: each(3.5, "math", "physics", "chemistry", "biology"),
        note: "SSC-তেও এই চার বিষয়ে ৩.৫০ লাগবে। HSC-তে গণিত না থাকলে নির্দেশিকার টীকা-২ দেখো।",
      },
      { name: "প্রাণিবিদ্যা, উদ্ভিদবিজ্ঞান, ভূগোল ও পরিবেশবিদ্যা, মনোবিজ্ঞান" },
    ],
  },
  {
    ...cu,
    key: "cu-b-2026",
    unit: "B ইউনিট",
    covers: "বাংলা, ইংরেজি, ইতিহাস, দর্শনসহ কলা ও মানববিদ্যার ৯টি বিষয়",
    exam: "৫ ফেব্রুয়ারি ২০২৭",
    notes: [cuIrregular, cuPay],
    rules: cuArts,
  },
  { ...cu, key: "cu-b1-2026", unit: "B1 উপ-ইউনিট", covers: "নাট্যকলা, চারুকলা, সংগীত", exam: "৩ ফেব্রুয়ারি ২০২৭", notes: ["MCQ-র সঙ্গে ব্যবহারিক পরীক্ষাও হয়, শুধু চবি ক্যাম্পাসে।", cuIrregular, cuPay], rules: cuArts },
  { ...cu, key: "cu-b2-2026", unit: "B2 উপ-ইউনিট", covers: "আরবি, ইসলামিক স্টাডিজ, পালি", exam: "৪ ফেব্রুয়ারি ২০২৭", notes: ["পরীক্ষা হয় শুধু চবি ক্যাম্পাসে।", cuIrregular, cuPay], rules: cuArts },
  {
    ...cu,
    key: "cu-c-2026",
    unit: "C ইউনিট",
    covers: "ব্যবসায় প্রশাসন অনুষদের সব বিষয়",
    exam: "২৯ জানুয়ারি ২০২৭",
    notes: [cuIrregular, cuPay],
    rules: [rule(["business", "humanities"], 3.5, 3, 6.5), rule(["science"], 3.5, 3, 7)],
  },
  {
    ...cu,
    key: "cu-d-2026",
    unit: "D ইউনিট",
    covers: "সমাজবিজ্ঞান, আইন, শিক্ষা (IER); মানবিকের জন্য ভূগোল ও মনোবিজ্ঞান",
    exam: "৬ ফেব্রুয়ারি ২০২৭",
    notes: [cuIrregular, cuPay],
    rules: [rule(ALL, 3.5, 3, 7)],
    departments: [
      { name: "আইন", minSsc: 4, minHsc: 3.5, minTotal: 8, needs: each(3, "english"), note: "SSC-তে ইংরেজিতে ৩.৫০ লাগবে।" },
      { name: "অর্থনীতি", needs: [{ anyOf: ["economics", "math"], min: 2 }] },
      { name: "রাজনীতি বিজ্ঞান, লোকপ্রশাসন, সমাজতত্ত্বসহ সমাজবিজ্ঞান অনুষদের অন্য বিষয়" },
      { name: "শিক্ষা (IER)", note: "বিজ্ঞান শাখার হলে HSC-তে জীববিজ্ঞান বা গণিত থাকতে হবে।" },
      { name: "ভূগোল ও পরিবেশবিদ্যা", groups: ["humanities"], needs: each(3, "geography") },
      { name: "মনোবিজ্ঞান", groups: ["humanities"], needs: each(3, "psychology") },
    ],
  },
  {
    ...cu,
    key: "cu-d1-2026",
    unit: "D1 উপ-ইউনিট",
    covers: "ফিজিক্যাল এডুকেশন অ্যান্ড স্পোর্টস সায়েন্স",
    exam: "৮ ফেব্রুয়ারি ২০২৭",
    notes: ["ব্যবহারিক পরীক্ষাও দিতে হয়, শুধু চবি ক্যাম্পাসে।", cuIrregular, cuPay],
    rules: [rule(ALL, 2.5, 2, 5.5)],
  },
];

// ── GST cluster ──────────────────────────────────────────────────────────

const gst = {
  university: "GST গুচ্ছ (২৩টি বিশ্ববিদ্যালয়)",
  sscYears: [2022, 2023, 2024],
  hscYears: [2025, 2026],
  end: "2027-01-15",
  fee: 1600,
  applyUrl: "https://gstadmission.ac.bd/",
  circularUrl: "https://neu.ac.bd/wp-content/uploads/2026/12/GST_Admission_Prospectus_2026_27.pdf",
};
const gstNote = "এটা ভর্তি পরীক্ষায় বসার শর্ত। পাস করার পর প্রতিটি বিশ্ববিদ্যালয় ও বিষয়ের নিজস্ব শর্ত থাকে।";

const gstCluster: Row[] = [
  {
    ...gst,
    key: "gst-a-2026",
    unit: "A ইউনিট (বিজ্ঞান)",
    covers: "HSC-তে বিজ্ঞান শাখার শিক্ষার্থীদের জন্য",
    exam: "২৭ মার্চ ২০২৭",
    notes: [gstNote, "পদার্থবিজ্ঞান ও রসায়ন বাধ্যতামূলক, সঙ্গে গণিত বা জীববিজ্ঞানের অন্তত একটি।", "আর্কিটেকচারের ড্রয়িং পরীক্ষা দিলে আরও ৳৬০০ লাগবে।"],
    rules: [rule(["science"], 3, 3, 6.5)],
  },
  {
    ...gst,
    key: "gst-b-2026",
    unit: "B ইউনিট (মানবিক)",
    covers: "HSC-তে মানবিক শাখার শিক্ষার্থীদের জন্য",
    exam: "২০ মার্চ ২০২৭",
    notes: [gstNote],
    rules: [rule(["humanities"], 2.75, 2.75, 6)],
  },
  {
    ...gst,
    key: "gst-c-2026",
    unit: "C ইউনিট (বাণিজ্য)",
    covers: "HSC-তে ব্যবসায় শিক্ষা শাখার শিক্ষার্থীদের জন্য",
    exam: "১৯ মার্চ ২০২৭",
    notes: [gstNote],
    rules: [rule(["business"], 2.75, 2.75, 6)],
  },
];

export const ADMISSION_2026: Omit<TAdmissionUnit, "status">[] = [...chittagong, ...dhaka, ...rajshahi, ...jahangirnagar, ...gstCluster].map(({ end, ...row }, order) => ({
  ...row,
  order,
  session: "২০২৬-২০২৭",
  applyEnd: new Date(`${end}T23:59:59+06:00`),
  notes: row.notes ?? [],
  departments: row.departments ?? [],
  checkedAt: new Date("2026-12-23T00:00:00+06:00"),
}));
