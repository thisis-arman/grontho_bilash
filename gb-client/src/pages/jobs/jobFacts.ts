import { bnNumber } from "../../i18n/labels";
import { JOB_EDUCATION, JOB_SECTORS, JobPosition, Notice } from "../../redux/features/notice/noticeApi";

// Turns what an admin typed about a circular into the short lines on the page.

export const sectorLabel = (value?: string | null) => JOB_SECTORS.find((s) => s.value === value)?.bn;
export const employerOf = (job: Notice) => job.details?.employer || job.sourceName;
export const money = (n: number) => n.toLocaleString("bn-BD");

// "সার্ভেয়ার, হিসাবরক্ষক, উচ্চমান সহকারী", the posts with most openings first.
export const jobHeadline = (job: Notice) => {
  const positions = [...(job.details?.positions ?? [])].sort((a, b) => (b.posts ?? 0) - (a.posts ?? 0));
  if (!positions.length) return job.title;
  const names = positions.map((p) => p.name);
  return names.length <= 3 ? names.join(", ") : `${names.slice(0, 2).join(", ")}সহ ${bnNumber(names.length)} ধরনের পদ`;
};

export const educationText = (job: Notice) => {
  if (job.details?.educationText) return job.details.educationText;
  const levels = JOB_EDUCATION.filter((e) => job.education?.includes(e.value)).map((e) => e.bn);
  return levels.join(", ");
};

export const ageText = (job: Notice) => {
  const { ageMin, ageMax } = job.details ?? {};
  if (ageMin && ageMax) return `${bnNumber(ageMin)} থেকে ${bnNumber(ageMax)} বছর`;
  if (ageMax) return `${bnNumber(ageMax)} বছর পর্যন্ত`;
  return ageMin ? `কমপক্ষে ${bnNumber(ageMin)} বছর` : "";
};

export const payText = ({ payMin, payMax }: JobPosition) => {
  if (payMin && payMax && payMin !== payMax) return `${money(payMin)}–${money(payMax)}`;
  const one = payMin || payMax;
  return one ? money(one) : "";
};

// The lowest starting pay among the posts.
export const salaryText = (job: Notice) => {
  if (job.details?.salary) return job.details.salary;
  const starts = (job.details?.positions ?? []).flatMap((p) => p.payMin || p.payMax || []);
  if (!starts.length) return "";
  const least = Math.min(...starts);
  const onlyOne = job.details!.positions.length === 1 && (!job.details!.positions[0].payMax || job.details!.positions[0].payMax === least);
  return `${money(least)} টাকা${onlyOne ? "" : " থেকে"}`;
};

// Is there enough to fill a card and a page of its own?
export const hasFacts = (job: Notice) => !!(job.details?.positions.length || job.details?.experience || job.details?.salary || job.education?.length);

export const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};
