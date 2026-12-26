import type { TNoticeAudience, TNoticeType } from "./notice.model";

// Sorts a notice by the words in its title. It is a first guess: an admin
// checks it before anything is published.

// Bangla letters such as য় can be stored in two ways; NFC makes them equal.
const norm = (s: string) => s.normalize("NFC");
const rx = (words: string) => new RegExp(norm(words), "i");

// Never saved: these name private people and their documents.
const PRIVATE = rx("passport|পাসপোর্ট");

// Staff and administration, not for students.
const OFFICE = rx(
  [
    "ছুটি মঞ্জুর|অর্জিত ছুটি|বদলি|পদায়ন|পদোন্নতি|টেন্ডার|দরপত্র|tender|travel|\\bNOC\\b|অনাপত্তি|এনওসি",
    "বিল |বিলের|প্রধান পরীক্ষক|পরীক্ষকগণ|পরীক্ষক নিবন্ধন|eTIF|নিরীক্ষক|বহিঃপরীক্ষক|নম্বর এন্ট্রি|নম্বর অনলাইনে এন্ট্রি|পরীক্ষক তালিকা|ওএমআর|ট্রাংক|ট্রাঙ্ক",
    "পদ সৃজন|কর্মকর্তা-কর্মচারী|কর্মকর্তাগণ|ভারপ্রাপ্ত|ম্যানেজিং কমিটি|গভর্নিং|এডহক|সম্মিলন|স্মারকলিপি|সভা |সভার |সফর|শোক",
    "বৃক্ষরোপ|পরিচ্ছন্নতা|অগ্রাধিকার কর্মসূচি|প্রতিষ্ঠান প্রতিষ্ঠার|পাঠদানের অনুমতি|স্বীকৃতি|এমপিও|^জনাব |^প্রফেসর |^professor |assistant director",
  ].join("|")
);

// A form fill-up notice is always worth a look, even when it also mentions
// office work: missing that deadline costs a student the exam.
const FORM = rx("(ফরম|ফর্ম) ?(পূরণ|পূরন|ফিলাপ|ফিলআপ)");

const TYPES: [TNoticeType, RegExp][] = [
  ["result", rx("ফলাফল|ফল প্রকাশ|উত্তীর্ণ|\\bresults?\\b")],
  ["form", rx("(ফরম|ফর্ম) ?(পূরণ|পূরন|ফিলাপ|ফিলআপ)|রেজিস্ট্রেশন|রেজিঃ|নিবন্ধন")],
  ["routine", rx("সময়সূচ|সময় সূচ|রুটিন|routine")],
  ["admission", rx("ভর্তি|admission")],
  ["scholarship", rx("বৃত্তি|scholarship|stipend")],
  ["job", rx("নিয়োগ|পদের|শূন্য পদ|recruitment")],
  ["exam", rx("পরীক্ষা|প্রবেশপত্র|কেন্দ্র তালিকা|বিসিএস|\\bexam")],
];

const AUDIENCES: [TNoticeAudience, RegExp][] = [
  ["ssc", rx("এসএসসি|এস\\.এস\\.সি|\\bSSC\\b|নবম শ্রেণি|দশম শ্রেণি|৯ম শ্রেণি|১০ম শ্রেণি")],
  ["hsc", rx("এইচএসসি|এইচ\\.এস\\.সি|\\bHSC\\b|একাদশ|দ্বাদশ")],
  ["university", rx("অনার্স|ডিগ্রি|ডিগ্রী|মাস্টার্স|স্নাতক|বিশ্ববিদ্যালয়")],
  ["madrasa", rx("মাদ্রাসা|মাদরাসা|দাখিল|আলিম|ফাজিল|কামিল")],
  ["technical", rx("ডিপ্লোমা|ভোকেশনাল|\\(ভোক|পলিটেকনিক|বিএমটি")],
  ["job", rx("বিসিএস|বি\\.সি\\.এস|নিয়োগ পরীক্ষা|নিয়োগ বিজ্ঞপ্তি")],
];

// Recruitment notices worth a job seeker's time. Appointment letters, waiting
// lists and postings name people who already have the job.
const CIRCULAR = rx("নিয়োগ ?(সংক্রান্ত )?(পুনঃ ?|সংশোধিত )?(বিজ্ঞপ্তি|সার্কুলার)|বিজ্ঞপ্তি.*(পদে|কর্মী) নিয়োগ|(দক্ষ )?কর্মী নিয়োগ|জনবল নিয়োগ|পদে নিয়োগের (জন্য|নিমিত্ত) (দরখাস্ত|আবেদন)|(recruitment|job|vacancy) (notice|circular|announcement)");
const RECRUITMENT_EXAM = rx("নিয়োগ.*(পরীক্ষা|ফলাফল|প্রবেশপত্র|সময়সূচ)|(পরীক্ষা|ফলাফল|প্রবেশপত্র|সময়সূচ).*নিয়োগ");
const NOT_FOR_APPLICANTS = rx("নিয়োগ ?পত্র|নিয়োগ আদেশ|পদায়ন|প্রজ্ঞাপন|বিধিমালা|অপেক্ষমা[ণন]|বিভাজন|পদোন্নতি|সভা|আইনজীবী|পরামর্শক|consultant|ঠিকাদার|স্বাস্থ্য পরীক্ষা|মেডিকেল বোর্ড|বাতিল|প্রশিক্ষণ|পরিদর্শক দল|পরিচালনা পর্ষদ");

export const sortJobNotice = (rawTitle: string): "job" | "result" | "exam" | null => {
  const title = norm(rawTitle);
  if (NOT_FOR_APPLICANTS.test(title)) return null;
  if (RECRUITMENT_EXAM.test(title)) return rx("ফলাফল").test(title) ? "result" : "exam";
  return CIRCULAR.test(title) ? "job" : null;
};

// Letters that name people who already have the job.
const APPOINTED = rx("নিয়োগ ?পত্র|নিয়োগ আদেশ");

export const isPrivate = (title: string) => PRIVATE.test(norm(title));

export const sortNotice = (rawTitle: string, sourceAudience?: TNoticeAudience) => {
  const title = norm(rawTitle);
  const audiences = AUDIENCES.filter(([, r]) => r.test(title)).map(([a]) => a);
  if (sourceAudience && !audiences.includes(sourceAudience)) audiences.push(sourceAudience);
  const type = TYPES.find(([, r]) => r.test(title))?.[0] ?? ("other" as TNoticeType);
  return {
    office: APPOINTED.test(title) || (OFFICE.test(title) && !FORM.test(title)),
    // "নিয়োগ" is also in the title of a recruitment exam's date or result.
    type: type === "job" && rx("পরীক্ষা|প্রবেশপত্র").test(title) && !CIRCULAR.test(title) ? ("exam" as TNoticeType) : type,
    audiences,
  };
};
