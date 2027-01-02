import { Link } from "react-router-dom";
import { container, textLink } from "../../components/ui/page";
import { useGetMyMistakesQuery } from "../../redux/features/exam/examApi";
import { usePageMeta } from "../../utils/usePageMeta";
import { LoadError, Loading } from "./parts";
import PracticeRunner from "./PracticeRunner";

// Everything the signed-in student got wrong and has not got right since.
const ExamMistakes = () => {
  usePageMeta("আমার ভুলগুলো", undefined, undefined, { noindex: true });
  const { data, isFetching, isError, refetch } = useGetMyMistakesQuery(undefined, { refetchOnMountOrArgChange: true });
  if (isFetching) return <Loading />;
  if (isError || !data) return <LoadError onRetry={refetch} />;
  if (!data.data.length)
    return (
      <div className={`${container} py-14`}>
        <h1 className="font-display text-3xl font-bold text-stone-900">এখন কোনো ভুল জমা নেই</h1>
        <p className="mt-3 max-w-xl text-lg leading-relaxed text-stone-800">প্র্যাকটিস বা টেস্টে যেগুলো ভুল হবে, সেগুলো এখানে চলে আসবে। পরে ঠিক করলে আবার সরে যাবে।</p>
        <Link to="/exams" className={textLink}>প্র্যাকটিস শুরু করো</Link>
      </div>
    );
  return <PracticeRunner title="আমার ভুলগুলো" back={{ to: "/exams", label: "প্রশ্ন ব্যাংক" }} questions={data.data} />;
};

export default ExamMistakes;
