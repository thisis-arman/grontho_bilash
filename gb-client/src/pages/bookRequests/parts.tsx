import { Link, useLocation, useNavigate } from "react-router-dom";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "../../components/dashboard/ui";
import { bnNumber, taka } from "../../i18n/labels";
import { useCurrentToken } from "../../redux/features/auth/authSlice";
import { BookRequest, useGetMyBookRequestsQuery, useJoinBookRequestMutation } from "../../redux/features/bookRequest/bookRequestApi";
import { useAppSelector } from "../../redux/hooks";
import { primary, secondary } from "../tuitions/parts";

export const priceText = (r: Pick<BookRequest, "maxPrice">) => `${taka(r.maxPrice)} পর্যন্ত`;
export const peopleText = (n: number) => `${bnNumber(n)} জনের লাগবে`;

// What the signed-in student has to do with each post.
export const useMyRequests = () => {
  const token = useAppSelector(useCurrentToken);
  const { data } = useGetMyBookRequestsQuery(undefined, { skip: !token });
  return {
    asked: new Map((data?.data.asked ?? []).map((r) => [r._id, r])),
    joined: new Set((data?.data.joined ?? []).map((r) => r._id)),
  };
};

export const RequestActions = ({ request, mine }: { request: BookRequest; mine: ReturnType<typeof useMyRequests> }) => {
  const token = useAppSelector(useCurrentToken);
  const navigate = useNavigate();
  const location = useLocation();
  const [join, { isLoading }] = useJoinBookRequestMutation();
  const own = mine.asked.get(request._id);
  const joined = mine.joined.has(request._id);

  if (own) {
    return (
      <p className="text-base text-stone-700">
        তোমার পোস্ট, {own.offers.length ? `${bnNumber(own.offers.length)}টা বই পাওয়া গেছে` : "এখনো কেউ বই দেয়নি"}।{" "}
        <Link to="/user/book-requests" className="inline-flex min-h-11 items-center font-semibold text-stone-900 underline decoration-amber-500 decoration-2 underline-offset-4">
          দেখো
        </Link>
      </p>
    );
  }
  const toggle = async () => {
    if (!token) return navigate("/login", { state: { from: location.pathname + location.search } });
    try {
      await join({ id: request._id, on: !joined }).unwrap();
      toast.success(joined ? "তোমার নাম সরিয়ে নিলাম।" : "ঠিক আছে, বইটা এলে ইমেইলে জানাব।");
    } catch (error) {
      toast.error(errorMessage(error, "হলো না, আবার চেষ্টা করো"));
    }
  };
  return (
    <div className="flex flex-wrap gap-2">
      <Link to={`/user/add-product?request=${request._id}`} className={`${primary} whitespace-nowrap !px-3 sm:!px-4`}>আমার কাছে আছে</Link>
      <button type="button" disabled={isLoading} aria-pressed={joined} onClick={toggle} className={`${secondary} whitespace-nowrap !px-3 sm:!px-4 ${joined ? "!border-stone-900" : ""}`}>
        {joined && <Check size={18} aria-hidden="true" className="mr-1.5" />}
        আমারও লাগবে
      </button>
    </div>
  );
};
