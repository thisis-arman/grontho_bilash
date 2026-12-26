import { bnNumber } from "../../i18n/labels";

export const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(d);

export const longDate = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

// Without the year, for a date in the coming weeks.
export const shortDate = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("bn-BD", { day: "numeric", month: "long", timeZone: "UTC" });

export const dayLabel = (iso: string) => {
  const now = new Date();
  if (iso === dayKey(now)) return "আজ";
  if (iso === dayKey(new Date(now.getTime() - 86_400_000))) return "গতকাল";
  if (iso.slice(0, 4) !== dayKey(now).slice(0, 4)) return longDate(iso);
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("bn-BD", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
};

export const daysLeft = (iso: string) => Math.round((Date.parse(iso.slice(0, 10)) - Date.parse(dayKey(new Date()))) / 86_400_000);

export const deadlineText = (iso: string) => {
  const left = daysLeft(iso);
  if (left < 0) return "সময় শেষ";
  return `শেষ তারিখ ${longDate(iso)}${left === 0 ? ", আজই" : `, আর ${bnNumber(left)} দিন`}`;
};
