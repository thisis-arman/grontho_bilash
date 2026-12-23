import type { TJobSector, TNoticeAudience } from "./notice.model";

// Official sites only. Most government sites share one portal system, so one
// reader covers them; National University has its own page.
export interface NoticeSource {
  key: string;
  name: string;
  page: string;
  reader: "portal" | "nu" | "brac";
  audience?: TNoticeAudience; // when everything from this source is for one group
  sector?: TJobSector; // what kind of employer its job circulars are for
  jobsOnly?: boolean; // offices whose other notices are not for students
}

const portal = (key: string, name: string, host: string, audience?: TNoticeAudience): NoticeSource => ({
  key,
  name,
  page: `https://${host}/pages/notices`,
  reader: "portal",
  audience,
});

// An employer: only its job circulars and recruitment exams are kept.
const jobs = (key: string, name: string, host: string, sector: TJobSector): NoticeSource => ({
  ...portal(`job-${key}`, name, host, "job"),
  sector,
  jobsOnly: true,
});

export const NOTICE_SOURCES: NoticeSource[] = [
  { key: "nu", name: "জাতীয় বিশ্ববিদ্যালয়", page: "https://www.nu.ac.bd/recent-news-notice.php", reader: "nu", audience: "university" },
  { ...portal("bpsc", "সরকারি কর্ম কমিশন (BPSC)", "bpsc.gov.bd", "job"), sector: "govt" },
  portal("bteb", "কারিগরি শিক্ষা বোর্ড", "bteb.gov.bd", "technical"),
  portal("bmeb", "মাদ্রাসা শিক্ষা বোর্ড", "bmeb.gov.bd", "madrasa"),
  portal("dshe", "মাধ্যমিক ও উচ্চশিক্ষা অধিদপ্তর", "dshe.gov.bd"),
  portal("shed", "শিক্ষা মন্ত্রণালয়", "shed.gov.bd"),
  portal("rajshahi", "রাজশাহী শিক্ষা বোর্ড", "rajshahieducationboard.gov.bd"),
  portal("cumilla", "কুমিল্লা শিক্ষা বোর্ড", "comillaboard.portal.gov.bd"),
  portal("dinajpur", "দিনাজপুর শিক্ষা বোর্ড", "dinajpureducationboard.gov.bd"),
  portal("chattogram", "চট্টগ্রাম শিক্ষা বোর্ড", "bise-ctg.portal.gov.bd"),

  // ── Employers ──────────────────────────────────────────────────────────
  jobs("icb", "ইনভেস্টমেন্ট কর্পোরেশন (ICB)", "icb.gov.bd", "bank"),
  jobs("bhbfc", "হাউস বিল্ডিং ফাইন্যান্স কর্পোরেশন (BHBFC)", "bhbfc.gov.bd", "bank"),
  jobs("pkb", "প্রবাসী কল্যাণ ব্যাংক", "pkb.gov.bd", "bank"),
  jobs("sbc", "সাধারণ বীমা কর্পোরেশন", "sbc.gov.bd", "bank"),
  jobs("jbc", "জীবন বীমা কর্পোরেশন", "jbc.gov.bd", "bank"),
  { key: "job-brac", name: "ব্র্যাক (BRAC)", page: "https://careers.brac.net/jobs", reader: "brac", audience: "job", sector: "ngo", jobsOnly: true },
  jobs("boesl", "বোয়েসেল (BOESL)", "boesl.gov.bd", "abroad"),
  jobs("bmet", "জনশক্তি কর্মসংস্থান ব্যুরো (BMET)", "bmet.gov.bd", "abroad"),
  jobs("probashi", "প্রবাসী কল্যাণ মন্ত্রণালয়", "probashi.gov.bd", "abroad"),
  jobs("lged", "স্থানীয় সরকার প্রকৌশল অধিদপ্তর (LGED)", "lged.gov.bd", "govt"),
  jobs("dphe", "জনস্বাস্থ্য প্রকৌশল অধিদপ্তর", "dphe.gov.bd", "govt"),
  jobs("minland", "ভূমি মন্ত্রণালয়", "minland.gov.bd", "govt"),
  jobs("bbs", "বাংলাদেশ পরিসংখ্যান ব্যুরো", "bbs.gov.bd", "govt"),
  jobs("mopa", "জনপ্রশাসন মন্ত্রণালয়", "mopa.gov.bd", "govt"),
  jobs("mora", "ধর্ম বিষয়ক মন্ত্রণালয়", "mora.gov.bd", "govt"),
  jobs("molwa", "মুক্তিযুদ্ধ বিষয়ক মন্ত্রণালয়", "molwa.gov.bd", "govt"),
  jobs("mopme", "প্রাথমিক ও গণশিক্ষা মন্ত্রণালয়", "mopme.gov.bd", "govt"),
  jobs("dpe", "প্রাথমিক শিক্ষা অধিদপ্তর", "dpe.gov.bd", "govt"),
  jobs("ntrca", "শিক্ষক নিবন্ধন (NTRCA)", "ntrca.gov.bd", "govt"),
  jobs("nctb", "পাঠ্যপুস্তক বোর্ড (NCTB)", "nctb.gov.bd", "govt"),
  jobs("eed", "শিক্ষা প্রকৌশল অধিদপ্তর", "eedmoe.gov.bd", "govt"),
  jobs("dghs", "স্বাস্থ্য অধিদপ্তর", "dghs.gov.bd", "govt"),
  jobs("hed", "স্বাস্থ্য প্রকৌশল অধিদপ্তর", "hed.gov.bd", "govt"),
  jobs("dgfp", "পরিবার পরিকল্পনা অধিদপ্তর", "dgfp.gov.bd", "govt"),
  jobs("dgda", "ঔষধ প্রশাসন অধিদপ্তর", "dgda.gov.bd", "govt"),
  jobs("dss", "সমাজসেবা অধিদপ্তর", "dss.gov.bd", "govt"),
  jobs("dwa", "মহিলা বিষয়ক অধিদপ্তর", "dwa.gov.bd", "govt"),
  jobs("dyd", "যুব উন্নয়ন অধিদপ্তর", "dyd.gov.bd", "govt"),
  jobs("dls", "প্রাণিসম্পদ অধিদপ্তর", "dls.gov.bd", "govt"),
  jobs("fisheries", "মৎস্য অধিদপ্তর", "fisheries.gov.bd", "govt"),
  jobs("dam", "কৃষি বিপণন অধিদপ্তর", "dam.gov.bd", "govt"),
  jobs("badc", "কৃষি উন্নয়ন কর্পোরেশন (BADC)", "badc.gov.bd", "govt"),
  jobs("bari", "কৃষি গবেষণা ইনস্টিটিউট (BARI)", "bari.gov.bd", "govt"),
  jobs("brri", "ধান গবেষণা ইনস্টিটিউট (BRRI)", "brri.gov.bd", "govt"),
  jobs("bina", "পরমাণু কৃষি গবেষণা ইনস্টিটিউট (BINA)", "bina.gov.bd", "govt"),
  jobs("bjri", "পাট গবেষণা ইনস্টিটিউট (BJRI)", "bjri.gov.bd", "govt"),
  jobs("barc", "কৃষি গবেষণা কাউন্সিল (BARC)", "barc.gov.bd", "govt"),
  jobs("dgfood", "খাদ্য অধিদপ্তর", "dgfood.gov.bd", "govt"),
  jobs("ddm", "দুর্যোগ ব্যবস্থাপনা অধিদপ্তর", "ddm.gov.bd", "govt"),
  jobs("dncrp", "ভোক্তা-অধিকার সংরক্ষণ অধিদপ্তর", "dncrp.gov.bd", "govt"),
  jobs("dip", "ইমিগ্রেশন ও পাসপোর্ট অধিদপ্তর", "dip.gov.bd", "govt"),
  jobs("fire", "ফায়ার সার্ভিস ও সিভিল ডিফেন্স", "fireservice.gov.bd", "govt"),
  jobs("ansar", "আনসার ও ভিডিপি", "ansarvdp.gov.bd", "govt"),
  jobs("acc", "দুর্নীতি দমন কমিশন (ACC)", "acc.org.bd", "govt"),
  jobs("biwta", "অভ্যন্তরীণ নৌ-পরিবহন কর্তৃপক্ষ (BIWTA)", "biwta.gov.bd", "govt"),
  jobs("railway", "বাংলাদেশ রেলওয়ে", "railway.gov.bd", "govt"),
  jobs("rthd", "সড়ক পরিবহন ও মহাসড়ক বিভাগ", "rthd.gov.bd", "govt"),
  jobs("pwd", "গণপূর্ত অধিদপ্তর", "pwd.gov.bd", "govt"),
  jobs("bcc", "বাংলাদেশ কম্পিউটার কাউন্সিল", "bcc.gov.bd", "govt"),
  jobs("doict", "আইসিটি অধিদপ্তর", "doict.gov.bd", "govt"),
  jobs("btrc", "টেলিযোগাযোগ নিয়ন্ত্রণ কমিশন (BTRC)", "btrc.gov.bd", "govt"),
  jobs("bsti", "বিএসটিআই (BSTI)", "bsti.gov.bd", "govt"),
  jobs("bsec", "সিকিউরিটিজ কমিশন (BSEC)", "bsec.gov.bd", "govt"),
  jobs("bscic", "বিসিক (BSCIC)", "bscic.gov.bd", "govt"),
  jobs("bcic", "রসায়ন শিল্প কর্পোরেশন (BCIC)", "bcic.gov.bd", "govt"),
  jobs("bpdb", "বিদ্যুৎ উন্নয়ন বোর্ড (BPDB)", "bpdb.gov.bd", "govt"),
  jobs("breb", "পল্লী বিদ্যুতায়ন বোর্ড (BREB)", "reb.gov.bd", "govt"),
  jobs("dpdc", "ঢাকা পাওয়ার ডিস্ট্রিবিউশন (DPDC)", "dpdc.gov.bd", "govt"),
  jobs("desco", "ঢাকা ইলেকট্রিক সাপ্লাই (DESCO)", "desco.gov.bd", "govt"),
  jobs("titas", "তিতাস গ্যাস", "titasgas.gov.bd", "govt"),
  jobs("petrobangla", "পেট্রোবাংলা", "petrobangla.org.bd", "govt"),
  jobs("bpc", "পেট্রোলিয়াম কর্পোরেশন (BPC)", "bpc.gov.bd", "govt"),
  jobs("islamic", "ইসলামিক ফাউন্ডেশন", "islamicfoundation.gov.bd", "govt"),
  jobs("rda", "পল্লী উন্নয়ন একাডেমি, বগুড়া", "rda.gov.bd", "govt"),
  jobs("bard", "পল্লী উন্নয়ন একাডেমি (BARD), কুমিল্লা", "bard.gov.bd", "govt"),
  jobs("pdbf", "পল্লী দারিদ্র্য বিমোচন ফাউন্ডেশন", "pdbf.gov.bd", "govt"),
  jobs("sfdf", "ক্ষুদ্র কৃষক উন্নয়ন ফাউন্ডেশন", "sfdf.gov.bd", "govt"),
];

// These sites turn automated readers away, or their terms ask for written
// permission first, so an admin checks them by hand.
export const MANUAL_SOURCES: { name: string; page: string; sector?: TJobSector }[] = [
  { name: "বাংলাদেশ ব্যাংক ও ব্যাংকার্স সিলেকশন (BSCS)", page: "https://erecruitment.bb.org.bd/", sector: "bank" },
  { name: "টেলিটক অলজবস: সব সরকারি আবেদন", page: "https://alljobs.teletalk.com.bd/jobs/government", sector: "govt" },
  { name: "বাংলাদেশ সেনাবাহিনী", page: "https://joinbangladesharmy.army.mil.bd/", sector: "govt" },
  { name: "বাংলাদেশ পুলিশ", page: "https://www.police.gov.bd/en/recruitment_information", sector: "govt" },
  { name: "পানি উন্নয়ন বোর্ড (BWDB)", page: "https://bwdb.gov.bd/job", sector: "govt" },
  { name: "বেপজা (BEPZA)", page: "https://www.bepza.gov.bd/", sector: "govt" },
  { name: "পিকেএসএফ (PKSF)", page: "https://recruitment.pksf.org.bd/", sector: "ngo" },
  { name: "বিডিজবস: বেসরকারি চাকরি", page: "https://www.bdjobs.com/", sector: "private" },
  { name: "ঢাকা শিক্ষা বোর্ড", page: "https://dhakaeducationboard.gov.bd/" },
  { name: "ময়মনসিংহ শিক্ষা বোর্ড", page: "https://mymensingheducationboard.gov.bd/" },
  { name: "শিক্ষা বোর্ড ফলাফল", page: "https://www.educationboardresults.gov.bd/" },
];
