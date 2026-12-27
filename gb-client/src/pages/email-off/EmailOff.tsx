import { Link, useSearchParams } from "react-router-dom";
import { btn, errorMessage } from "../../components/dashboard/ui";
import { pageTitle, textLink } from "../../components/ui/page";
import { useStopBoardEmailsMutation } from "../../redux/features/board/boardApi";

// Opened from the link at the end of every board email. One tap, no login.
const EmailOff = () => {
  const [params] = useSearchParams();
  const [stop, { isLoading, isSuccess, error }] = useStopBoardEmailsMutation();

  return (
    <div className="mx-auto max-w-xl px-4 pb-24 pt-12 sm:pt-16">
      <h1 className={pageTitle}>{isSuccess ? "মেইল বন্ধ হয়েছে" : "মেইল বন্ধ করবে?"}</h1>
      <p className="mt-3 text-lg leading-relaxed text-stone-600">
        {isSuccess ? "আর পাঠাব না। আবার চাইলে আমার বোর্ড থেকে চালু করতে পারবে।" : "পরীক্ষা, নোটিশ, আবেদনের শেষ তারিখ বা খোঁজা বইয়ের কোনো মেইল আর যাবে না। অর্ডারের মেইল আগের মতোই পাবে।"}
      </p>
      {error && (
        <p role="alert" className="mt-4 text-base font-semibold text-red-700">
          {errorMessage(error, "বন্ধ করা গেল না। নেট দেখে আবার চেষ্টা করো।")}
        </p>
      )}
      {!isSuccess && (
        <button type="button" disabled={isLoading} onClick={() => stop({ u: params.get("u") ?? "", t: params.get("t") ?? "" })} className={`${btn.primary} mt-6 min-h-12 px-6 text-lg`}>
          {isLoading ? "বন্ধ হচ্ছে..." : "মেইল বন্ধ করো"}
        </button>
      )}
      <p className="mt-6">
        <Link to="/user/dashboard?show=alerts" className={textLink}>
          কোনটা চাই, সেটা ঠিক করি
        </Link>
      </p>
    </div>
  );
};

export default EmailOff;
