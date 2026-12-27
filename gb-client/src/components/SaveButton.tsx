import { Bookmark } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useGetSavedIdsQuery, useSetSavedMutation } from "../redux/features/board/boardApi";
import { selectCurrentUser } from "../redux/features/auth/authSlice";
import { useAppSelector } from "../redux/hooks";
import { errorMessage } from "./dashboard/ui";

// Keeps a circular on the student's board, and has its last date emailed.
const SaveButton = ({ id, className, iconOnly = false, name }: { id: string; className: string; iconOnly?: boolean; name: string }) => {
  const user = useAppSelector(selectCurrentUser);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { data } = useGetSavedIdsQuery(undefined, { skip: !user });
  const [setSaved, { isLoading }] = useSetSavedMutation();
  const saved = !!user && !!data?.data.includes(id);

  const toggle = async () => {
    if (!user) {
      toast.info("সেভ করতে আগে লগইন করো।");
      navigate("/login", { state: { from: pathname } });
      return;
    }
    try {
      await setSaved({ id, saved: !saved }).unwrap();
      toast.success(saved ? "সেভ থেকে বাদ দেওয়া হলো" : "সেভ হয়েছে, আমার বোর্ডে পাবে");
    } catch (error) {
      toast.error(errorMessage(error, "সেভ করা গেল না। আবার চেষ্টা করো।"));
    }
  };

  return (
    <button type="button" onClick={toggle} disabled={isLoading} aria-pressed={saved} aria-label={iconOnly ? `${name} সেভ করো` : undefined} className={className}>
      <Bookmark size={20} aria-hidden="true" className={saved ? "fill-amber-400 text-amber-600" : ""} />
      {!iconOnly && (saved ? "সেভ করা আছে" : "সেভ করো")}
    </button>
  );
};

export default SaveButton;
