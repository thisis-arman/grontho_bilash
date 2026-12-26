import { Link } from "react-router-dom";
import { bnNumber } from "../../i18n/labels";
import type { Notice } from "../../redux/features/notice/noticeApi";
import { daysLeft, shortDate } from "../notices/noticeDates";
import { ageText, educationText, employerOf, hasFacts, jobHeadline, salaryText, sectorLabel } from "./jobFacts";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2";
export const primary = `inline-flex min-h-11 items-center justify-center rounded-xl bg-amber-400 px-3 py-2 text-center text-base font-semibold text-stone-900 transition-colors hover:bg-amber-300 ${focus}`;
export const secondary = `inline-flex min-h-11 items-center justify-center rounded-xl border border-stone-300 bg-white px-3 py-2 text-center text-base font-semibold text-stone-900 transition-colors hover:border-stone-500 ${focus}`;

export const OrgLine = ({ job }: { job: Notice }) => (
  <p className="flex items-start justify-between gap-3 text-[15px] text-stone-600">
    <span className="min-w-0 break-words">{employerOf(job)}</span>
    {job.sector && <span className="whitespace-nowrap rounded-md bg-stone-100 px-2 text-sm font-semibold leading-6 text-stone-700">{sectorLabel(job.sector)}</span>}
  </p>
);

const Left = ({ iso }: { iso?: string | null }) => {
  if (!iso) return <p className="self-center text-[15px] text-stone-600">শেষ তারিখ সার্কুলারে দেখো</p>;
  const left = daysLeft(iso);
  return (
    <p className={left <= 5 ? "text-red-700" : "text-stone-900"}>
      <b className="font-display text-[2rem] font-bold leading-tight">{left > 0 ? bnNumber(left) : "আজ"}</b>{" "}
      <span className={`text-[15px] ${left <= 5 ? "" : "text-stone-600"}`}>{left > 0 ? "দিন বাকি" : "শেষ দিন"}</span>
    </p>
  );
};

const JobCard = ({ job }: { job: Notice }) => {
  const known = hasFacts(job);
  const age = ageText(job);
  const facts = [
    ["শেষ তারিখ", job.deadline ? shortDate(job.deadline) : ""],
    ["যোগ্যতা", educationText(job)],
    [job.details?.positions.length ? "মূল বেতন" : "বেতন", salaryText(job)],
    age ? ["বয়স", age] : ["অভিজ্ঞতা", job.details?.experience],
  ].filter((f): f is [string, string] => !!f[1]);
  const headline = jobHeadline(job);

  return (
    <li className="flex min-w-0 flex-col rounded-2xl border border-stone-200 bg-white p-5">
      <OrgLine job={job} />
      <h2 className="mt-2 break-words text-xl font-semibold leading-snug text-stone-900">{headline}</h2>
      {known ? (
        <>
          <div className="mt-3.5 grid grid-cols-2 border-y border-stone-200 py-2.5">
            <p>
              <b className="font-display text-[2rem] font-bold leading-tight text-stone-900">{job.posts ? bnNumber(job.posts) : "—"}</b>{" "}
              <span className="text-[15px] text-stone-600">{job.posts ? "টি পদ" : "পদসংখ্যা লেখা নেই"}</span>
            </p>
            <div className="flex border-l border-stone-200 pl-4">
              <Left iso={job.deadline} />
            </div>
          </div>
          <dl className="mb-5 mt-3.5 grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-2.5 gap-y-1.5 text-[15px]">
            {facts.map(([name, value]) => (
              <div key={name} className="contents">
                <dt className="text-stone-600">{name}</dt>
                <dd className="break-words font-semibold text-stone-900">{value}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <p className="mb-5 mt-3.5 text-base text-stone-600">
          {job.deadline ? `শেষ তারিখ ${shortDate(job.deadline)}। পদসংখ্যা আর যোগ্যতা মূল সার্কুলারে দেখে নাও।` : "পদসংখ্যা, যোগ্যতা আর শেষ তারিখ মূল সার্কুলারে দেখে নাও।"}
        </p>
      )}
      <div className="mt-auto grid grid-cols-2 gap-2.5">
        {known && (
          <Link to={`/jobs/${job._id}`} aria-label={`বিস্তারিত দেখো: ${headline}`} className={primary}>
            বিস্তারিত দেখো
          </Link>
        )}
        <a href={job.url} target="_blank" rel="noopener noreferrer" aria-label={`মূল সার্কুলার: ${headline} (নতুন ট্যাবে খুলবে)`} className={known ? secondary : `${primary} col-span-2`}>
          মূল সার্কুলার
        </a>
      </div>
    </li>
  );
};

export default JobCard;
