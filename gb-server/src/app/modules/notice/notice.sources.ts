import type { TNoticeAudience } from "./notice.model";

// Official sites only. Most government sites share one portal system, so one
// reader covers them; National University has its own page.
export interface NoticeSource {
  key: string;
  name: string;
  page: string;
  reader: "portal" | "nu";
  audience?: TNoticeAudience; // when everything from this source is for one group
}

const portal = (key: string, name: string, host: string, audience?: TNoticeAudience): NoticeSource => ({
  key,
  name,
  page: `https://${host}/pages/notices`,
  reader: "portal",
  audience,
});

export const NOTICE_SOURCES: NoticeSource[] = [
  { key: "nu", name: "জাতীয় বিশ্ববিদ্যালয়", page: "https://www.nu.ac.bd/recent-news-notice.php", reader: "nu", audience: "university" },
  portal("bpsc", "সরকারি কর্ম কমিশন (BPSC)", "bpsc.gov.bd", "job"),
  portal("bteb", "কারিগরি শিক্ষা বোর্ড", "bteb.gov.bd", "technical"),
  portal("bmeb", "মাদ্রাসা শিক্ষা বোর্ড", "bmeb.gov.bd", "madrasa"),
  portal("dshe", "মাধ্যমিক ও উচ্চশিক্ষা অধিদপ্তর", "dshe.gov.bd"),
  portal("shed", "শিক্ষা মন্ত্রণালয়", "shed.gov.bd"),
  portal("rajshahi", "রাজশাহী শিক্ষা বোর্ড", "rajshahieducationboard.gov.bd"),
  portal("cumilla", "কুমিল্লা শিক্ষা বোর্ড", "comillaboard.portal.gov.bd"),
  portal("dinajpur", "দিনাজপুর শিক্ষা বোর্ড", "dinajpureducationboard.gov.bd"),
  portal("chattogram", "চট্টগ্রাম শিক্ষা বোর্ড", "bise-ctg.portal.gov.bd"),
];

// These sites turn automated readers away, so an admin checks them by hand.
export const MANUAL_SOURCES = [
  { name: "ঢাকা শিক্ষা বোর্ড", page: "https://dhakaeducationboard.gov.bd/" },
  { name: "ময়মনসিংহ শিক্ষা বোর্ড", page: "https://mymensingheducationboard.gov.bd/" },
  { name: "শিক্ষা বোর্ড ফলাফল", page: "https://www.educationboardresults.gov.bd/" },
];
