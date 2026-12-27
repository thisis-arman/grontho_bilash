import { Link, useParams } from "react-router-dom";
import { bnNumber } from "../../i18n/labels";
import { useGetJobQuery } from "../../redux/features/notice/noticeApi";
import SaveButton from "../../components/SaveButton";
import { usePageMeta } from "../../utils/usePageMeta";
import { daysLeft, longDate } from "../notices/noticeDates";
import { OrgLine, primary, secondary } from "./JobCard";
import { ageText, educationText, employerOf, hostOf, payText, salaryText } from "./jobFacts";

// Everything a circular says that decides whether to apply, before opening
// the circular itself.

const JobDetail = () => {
  const { id = "" } = useParams();
  const { data, isLoading, error, refetch } = useGetJobQuery(id);
  const job = data?.data;
  const details = job?.details;
  const positions = details?.positions ?? [];
  const missing = !!error && "status" in error && error.status === 404;

  // Same wording as jobMeta in gb-server/src/app/modules/seo/seo.meta.ts.
  const names = positions.map((p) => p.name);
  usePageMeta(
    job ? (names.length ? `${employerOf(job)}: ${job.posts ? `${bnNumber(job.posts)}টি পদে নিয়োগ` : "নিয়োগ বিজ্ঞপ্তি"}` : `${job.title} – ${employerOf(job)}`) : "চাকরির সার্কুলার",
    job
      ? `${names.length ? `পদ: ${names.slice(0, 4).join(", ")}। ` : ""}${job.deadline ? `আবেদনের শেষ তারিখ ${longDate(job.deadline)}। ` : ""}যোগ্যতা, বেতন, আবেদনের নিয়ম আর মূল সার্কুলার দেখো।`
      : undefined,
    undefined,
    { type: "article", noindex: missing || (!!job && !names.length) }
  );

  const back = (
    <Link to="/jobs" className="rounded text-base text-stone-600 underline underline-offset-4 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400">
      সব চাকরির সার্কুলার
    </Link>
  );

  const body = () => {
    if (isLoading) return <div className="mt-6 h-72 animate-pulse rounded-2xl bg-stone-100 motion-reduce:animate-none" />;
    if (!job) {
      return (
        <div className="mt-6">
          <p className="text-lg text-stone-700">{missing ? "এই সার্কুলারটা আর নেই।" : "সার্কুলারটা লোড করা গেল না।"}</p>
          {!missing && (
            <button type="button" onClick={refetch} className={`${primary} mt-4`}>
              আবার চেষ্টা করো
            </button>
          )}
        </div>
      );
    }
    const left = job.deadline ? daysLeft(job.deadline) : null;
    const closed = left !== null && left < 0;
    const facts = [
      ["আবেদন শুরু", details?.applyFrom ? longDate(details.applyFrom) : ""],
      ["শেষ তারিখ", job.deadline ? `${longDate(job.deadline)}${details?.closingTime ? `, ${details.closingTime}` : ""}` : "সার্কুলারে দেখো"],
      ["বয়স", ageText(job)],
      ["আবেদন ফি", details?.fee],
      ["যোগ্যতা", positions.length ? "" : educationText(job)],
      ["অভিজ্ঞতা", details?.experience],
      ["বেতন", positions.some(payText) ? "" : salaryText(job)],
      ["কাজের জায়গা", details?.place],
    ].filter((f): f is [string, string] => !!f[1]);
    const pdf = /\.pdf($|\?)/i.test(job.url);
    const columns = {
      posts: positions.some((p) => p.posts),
      grade: positions.some((p) => p.grade),
      pay: positions.some(payText),
      education: positions.some((p) => p.education),
    };
    const cell = "md:table-cell md:border-b md:border-stone-200 md:py-3 md:pr-4 md:align-top";
    const label = "text-stone-600 md:hidden";

    return (
      <>
        <div className="mt-6 flex justify-start [&>p]:justify-start [&>p]:text-[17px]">
          <OrgLine job={job} />
        </div>
        <h1 className="mt-3 break-words font-display text-3xl font-bold leading-tight text-stone-900 sm:text-[2.75rem]">
          {names.length ? (job.posts ? `${bnNumber(job.posts)}টি পদে নিয়োগ` : names.length <= 3 ? names.join(", ") : "নিয়োগ বিজ্ঞপ্তি") : job.title}
        </h1>
        {left !== null && (
          <p className={`mt-2 text-lg font-semibold ${left <= 5 ? "text-red-700" : "text-stone-700"}`}>
            {closed ? "আবেদনের সময় শেষ" : left === 0 ? "আজই শেষ দিন" : `আর ${bnNumber(left)} দিন বাকি`}
          </p>
        )}

        <dl className="mt-6 grid gap-x-8 gap-y-5 border-y border-stone-200 py-5 sm:grid-cols-2 lg:grid-cols-4">
          {facts.map(([name, value]) => (
            <div key={name} className="min-w-0">
              <dt className="text-[15px] text-stone-600">{name}</dt>
              <dd className="break-words text-lg font-semibold leading-snug text-stone-900">{value}</dd>
            </div>
          ))}
        </dl>

        {positions.length > 0 && (
          <>
            <h2 className="mt-9 font-display text-2xl font-bold text-stone-900">{columns.posts ? "কোন পদে কতজন" : "কোন কোন পদ"}</h2>
            <table className="mt-2 block w-full text-[17px] text-stone-900 md:table">
              <thead className="hidden text-left text-[15px] text-stone-600 md:table-header-group">
                <tr className="[&>th]:border-b [&>th]:border-stone-200 [&>th]:py-3 [&>th]:pr-4 [&>th]:font-normal">
                  <th scope="col">পদ</th>
                  {columns.posts && <th scope="col">পদসংখ্যা</th>}
                  {columns.grade && <th scope="col">গ্রেড</th>}
                  {columns.pay && <th scope="col">বেতন (টাকা)</th>}
                  {columns.education && <th scope="col">যোগ্যতা</th>}
                </tr>
              </thead>
              <tbody className="block md:table-row-group">
                {positions.map((p, i) => (
                  <tr key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 border-b border-stone-200 py-4 md:table-row md:border-0 md:py-0">
                    <th scope="row" className={`min-w-0 break-words text-left font-semibold md:max-w-xs ${cell}`}>
                      {p.name}
                    </th>
                    {columns.posts && (
                      <td className={`whitespace-nowrap font-semibold ${cell}`}>
                        {p.posts ? bnNumber(p.posts) : "—"}
                        {!!p.posts && <span className="md:hidden">টি</span>}
                      </td>
                    )}
                    {columns.grade && (
                      <td className={`col-span-2 text-base md:text-[17px] ${p.grade ? "" : "hidden"} ${cell}`}>
                        <span className={label}>গ্রেড </span>
                        {p.grade ? bnNumber(p.grade) : "—"}
                      </td>
                    )}
                    {columns.pay && (
                      <td className={`col-span-2 text-base md:whitespace-nowrap md:text-[17px] ${payText(p) ? "" : "hidden"} ${cell}`}>
                        <span className={label}>বেতন </span>
                        {payText(p) || "—"}
                        <span className={label}> টাকা</span>
                      </td>
                    )}
                    {columns.education && (
                      <td className={`col-span-2 break-words text-base md:text-[17px] ${p.education ? "" : "hidden"} ${cell}`}>
                        <span className={label}>যোগ্যতা: </span>
                        {p.education || "—"}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {details?.note && <p className="mt-6 max-w-3xl whitespace-pre-line text-[17px] leading-relaxed text-stone-700">{details.note}</p>}

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {details?.applyUrl && !closed && (
            <a href={details.applyUrl} target="_blank" rel="noopener noreferrer" className={`${primary} !px-6 !py-3`}>
              আবেদন করো ({hostOf(details.applyUrl)})
            </a>
          )}
          <a href={job.url} target="_blank" rel="noopener noreferrer" className={`${details?.applyUrl && !closed ? secondary : primary} !px-6 !py-3`}>
            মূল সার্কুলার{pdf ? " (PDF)" : ` (${hostOf(job.url)})`}
          </a>
          {!closed && <SaveButton id={job._id} name={employerOf(job)} className={`${secondary} gap-2 !px-6 !py-3`} />}
        </div>
        <p className="mt-6 max-w-3xl text-base leading-relaxed text-stone-600">
          তথ্যগুলো মূল সার্কুলার থেকে তোলা। আবেদনের আগে সার্কুলারের সাথে মিলিয়ে নিও। গ্রন্থবিলাস চাকরি দেয় না, আবেদনের টাকাও নেয় না।
        </p>
      </>
    );
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
        {back}
        {body()}
      </div>
    </div>
  );
};

export default JobDetail;
