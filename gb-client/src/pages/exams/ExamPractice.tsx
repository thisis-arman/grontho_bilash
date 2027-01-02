import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { container, textLink } from "../../components/ui/page";
import { EXAMS, subjectBn, useGetExamQuery } from "../../redux/features/exam/examApi";
import { usePageMeta } from "../../utils/usePageMeta";
import { bnNumber } from "../../i18n/labels";
import { examDate, readPractice, readTest, scoreOf, writePractice } from "./exam";
import { LoadError, Loading } from "./parts";
import PracticeRunner from "./PracticeRunner";

// /exams/:slug             every question
//   ?subject=math          one subject
//   ?from=test             every answer of the test just taken
//   ?from=mistakes         only what went wrong in that test
const ExamPractice = () => {
  const { slug = "" } = useParams();
  const [params] = useSearchParams();
  const subject = params.get("subject");
  const from = params.get("from");
  const { data, isLoading, isError, error, refetch } = useGetExamQuery(slug);
  const paper = data?.data.paper;
  const exam = EXAMS.find((e) => e.value === paper?.exam)?.bn ?? "";
  usePageMeta(
    paper && `${paper.title}: প্রশ্ন, উত্তর ও ব্যাখ্যা`,
    paper && `${paper.title} (${examDate(paper.date)}) পরীক্ষার ${bnNumber(paper.ready)}টা প্রশ্ন, উত্তর আর সহজ ব্যাখ্যা। একটা একটা করে প্র্যাকটিস করো, নাহলে টাইমার অন করে টেস্ট দাও।`,
    undefined,
    { noindex: !!paper && !paper.ready }
  );
  // Read once per visit, so answering does not move the starting point.
  const key = `${slug}|${subject}|${from}`;
  const [saved, setSaved] = useState(() => ({ key, practice: readPractice(slug), test: readTest(slug) }));
  if (saved.key !== key) setSaved({ key, practice: readPractice(slug), test: readTest(slug) });

  if (isLoading) return <Loading />;
  if (isError || !data || !paper) return <LoadError missing={(error as { status?: number } | undefined)?.status === 404} onRetry={refetch} />;

  const all = data.data.questions;
  const test = saved.test?.finishedAt ? saved.test : null;
  const wrong = test ? new Set(scoreOf(all, test.answers, 0).wrongIds) : null;
  const questions = from === "mistakes" && wrong ? all.filter((q) => wrong.has(q._id)) : subject ? all.filter((q) => q.subject === subject) : all;
  const hub = { to: `/exams?exam=${paper.exam}`, label: `${exam}-এর সব প্রশ্ন` };
  const result = { to: `/exams/${slug}/test`, label: "রেজাল্টে ফেরো" };

  if (!questions.length)
    return (
      <div className={`${container} py-14`}>
        <h1 className="font-display text-3xl font-bold text-stone-900">{paper.title}</h1>
        <p className="mt-3 text-lg text-stone-800">এখানে এখনো প্রশ্ন দেওয়া হয়নি। কাজ চলছে।</p>
        <Link to={hub.to} className={textLink}>{hub.label}</Link>
      </div>
    );
  if (from === "test" && test) return <PracticeRunner key={key} title={paper.title} back={result} questions={all} start={test.answers} reviewing />;
  if (from === "mistakes" && test) return <PracticeRunner key={key} title={`${paper.title}: টেস্টের ভুলগুলো`} back={result} questions={questions} />;
  return (
    <PracticeRunner
      key={key}
      title={subject ? `${paper.title}: ${subjectBn(subject)}` : paper.title}
      back={hub}
      questions={questions}
      start={saved.practice}
      onChange={(answers) => writePractice(slug, answers)}
    />
  );
};

export default ExamPractice;
