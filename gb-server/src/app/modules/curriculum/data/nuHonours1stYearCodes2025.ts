// NU changed every Honours 1st year course code (2024-2025 curriculum) from
// six to seven digits for the 2025 1st year exam, and publishes results under
// the new codes: notice 6229, 30 November 2026, with its "Changes of Course
// Codes" list. This file is that list per department, as old codes, plus the
// credits the list prints where they are not 4.
//
// New code = "8" + (old code + 50) for every row of the list, except the
// History department's own courses and the three courses compulsory for all,
// which the list maps separately (FIXED below).

export const CODE_CHANGE_NOTICE = {
  number: "6229",
  date: "2026-11-30",
  url: "https://www.nu.ac.bd/uploads/notices/notice_6229_pub_date_30112026.pdf",
};

const FIXED: Record<string, string> = {
  // History (BA) department courses.
  "211503": "8211551",
  "211505": "8211553",
  "211507": "8211555",
  "211509": "8211557",
  // Compulsory for all. NU's syllabus PDFs printed 219901/219903/219904;
  // the list's "present codes" are 211521/216601/216602. Both map the same.
  "211521": "8211571",
  "219901": "8211571",
  "216601": "8216651",
  "219903": "8216651",
  "216602": "8216652",
  "219904": "8216652",
};

export const newFirstYearCode = (old: string) => FIXED[old] ?? (old === "212111" ? "8212159" : `8${Number(old) + 50}`);

const COMPULSORY = ["211521", "216601", "216602"];
const two = (...codes: string[]) => Object.fromEntries(codes.map((c) => [c, 2]));

// "<program>/<department>" as in nuHonours2024.ts → old codes in the list,
// and credits that differ from 4 (ICT is 3 and its lab 1 everywhere).
export const FIRST_YEAR_CODE_LIST: Record<string, { codes: string[]; credits?: Record<string, number> }> = {
  "BA/Bangla": { codes: ["211001", "211003", "211005", "211007", "212009", "212109", "211909", ...COMPULSORY] },
  "BA/English": { codes: ["211101", "211103", "211105", "211107", "212009", "211909", "211009", ...COMPULSORY] },
  "BA/Arabic": { codes: ["211201", "211203", "211205", "211207", "211711", ...COMPULSORY] },
  "BA/Sanskrit": { codes: ["211301", "211303", "211305", "211307", "211011", "212009", "211909", ...COMPULSORY] },
  "BA/History": { codes: ["211503", "211505", "211507", "211509", "212009", "212209", "211909", ...COMPULSORY] },
  "BA/Islamic History and Culture": { codes: ["211601", "211603", "211605", "211607", "212009", "212209", "211909", ...COMPULSORY] },
  "BA/Philosophy": { codes: ["211701", "211703", "211705", "211707", "212009", "212109", "211909", ...COMPULSORY] },
  "BA/Islamic Studies": { codes: ["211801", "211803", "211805", "211807", "212009", "212109", "211909", ...COMPULSORY] },
  "BA/Library and Information Science": { codes: ["213801", "213803", "213805", "213807", "212009", "212109", ...COMPULSORY] },
  "BSS/Political Science": { codes: ["211901", "211903", "211905", "211907", "212009", "212109", "212209", ...COMPULSORY] },
  "BSS/Sociology": { codes: ["212001", "212003", "212005", "212007", "212209", "211909", ...COMPULSORY] },
  "BSS/Social Work": { codes: ["212101", "212103", "212105", "212107", "213407", "212009", ...COMPULSORY] },
  "BSS/Economics": { codes: ["212201", "212203", "212205", "212207", "212009", "212109", ...COMPULSORY] },
  "BSS/Anthropology": { codes: ["214001", "214003", "214005", "214007", "211909", ...COMPULSORY] },
  "BSc/Physics": {
    codes: ["212701", "212703", "212705", "212706", "213709", "213711", "212807", "212808", "213607", "213610", ...COMPULSORY],
    credits: two("213711", "212808", "213610"),
  },
  "BSc/Chemistry": {
    codes: ["212801", "212803", "212805", "212806", "212810", "213709", "213711", "212707", "212709", ...COMPULSORY],
    credits: two("212806", "212810", "213711", "212709"),
  },
  "BSc/Biochemistry and Molecular Biology": {
    codes: ["212901", "212903", "212905", "212906", "213007", "213008", "213107", "213108", ...COMPULSORY],
    credits: two("213008", "213108"),
  },
  "BSc/Botany": {
    codes: ["213001", "213003", "213005", "213006", "212807", "212808", "213107", "213108", ...COMPULSORY],
    credits: two("212808", "213108"),
  },
  "BSc/Zoology": {
    codes: ["213101", "213103", "213105", "213106", "212807", "212808", "213007", "213008", ...COMPULSORY],
    credits: two("212808", "213008"),
  },
  "BSc/Geography and Environment": {
    codes: [
      "213201", "213203", "213205", "213206", "212807", "212808", "213709", "213711", "213007", "213008",
      "213107", "213108", "213607", "213610", "212009", "212109", "211909", "213407", "212209", ...COMPULSORY,
    ],
    credits: two("212808", "213711", "213008", "213108", "213610"),
  },
  "BSc/Soil Science": {
    codes: ["213301", "213303", "213305", "213306", "212807", "212808", "213007", "213008", ...COMPULSORY],
    credits: two("212808", "213008"),
  },
  "BSc/Psychology": {
    codes: ["213401", "213403", "213405", "213406", "211709", "211909", "212009", "212109", "213107", "213207", ...COMPULSORY],
  },
  "BSc/Home Economics": {
    codes: ["213501", "213503", "213505", "213506", "212807", "212808", "213407", "213408", ...COMPULSORY],
    credits: two("212808", "213408"),
  },
  "BSc/Statistics": {
    codes: ["213601", "213603", "213605", "213606", "213608", "213709", "213711", "212209", "212211", ...COMPULSORY],
    credits: two("213606", "213608", "213711", "212211"),
  },
  "BSc/Mathematics": {
    codes: [
      "213701", "213703", "213705", "213706", "212209", "212211", "212707", "212709", "212807", "212808",
      "213607", "213610", ...COMPULSORY,
    ],
    credits: two("212211", "212709", "212808", "213610"),
  },
  "BSc/Environment Science": {
    codes: ["214401", "214403", "214405", "214406", "212807", "212808", "213207", "213208", "213607", "213610", ...COMPULSORY],
    credits: two("212808", "213208", "213610"),
  },
  "BBA/Marketing": { codes: ["212301", "212303", "212305", "212307", "212309", "212311", ...COMPULSORY] },
  "BBA/Finance and Banking": { codes: ["212401", "212403", "212405", "212407", "212409", "212411", ...COMPULSORY] },
  "BBA/Accounting": { codes: ["212501", "212503", "212505", "212507", "212509", "212511", ...COMPULSORY] },
  "BBA/Management": { codes: ["212601", "212603", "212605", "212607", "212609", "212611", ...COMPULSORY] },
  // All five music departments share one list.
  "BA/Music": { codes: ["214501", "214503", "214504", "214506", "212009", "212109", "211909", ...COMPULSORY] },
};

// Codes GB had that NU's list prints differently: the compulsory courses'
// syllabus codes, and Music's Introduction to Social Work (212111 on GB).
const ALIAS: Record<string, string> = { "219901": "211521", "219903": "216601", "219904": "216602", "212111": "212109" };

export const firstYearListCode = (old: string) => ALIAS[old] ?? old;

export const firstYearListFor = (program: string, department: string) =>
  FIRST_YEAR_CODE_LIST[`${program}/${department}`] ?? (/^Music/i.test(department) ? FIRST_YEAR_CODE_LIST["BA/Music"] : undefined);

// Credits the list prints for one course of a department (4 unless noted).
export const firstYearCredits = (program: string, department: string, old: string) => {
  const key = ALIAS[old] ?? old;
  if (key === "216601") return 3;
  if (key === "216602") return 1;
  return firstYearListFor(program, department)?.credits?.[key] ?? 4;
};

export const inFirstYearList = (program: string, department: string, old: string) =>
  !!firstYearListFor(program, department)?.codes.includes(ALIAS[old] ?? old);
