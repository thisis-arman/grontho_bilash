import { useState } from "react";
import { toast } from "sonner";
import { btn, errorMessage } from "../../../../components/dashboard/ui";
import { Board, BoardAlerts, useSaveBoardAlertsMutation } from "../../../../redux/features/board/boardApi";
import { card, FormPage, Switch } from "./parts";

const ROWS: { key: keyof BoardAlerts; label: string; desc: string }[] = [
  { key: "exam", label: "পরীক্ষার আগে", desc: "প্রথম পরীক্ষার ৭ দিন আগে, আর প্রতিটা পরীক্ষার আগের দিন" },
  { key: "deadline", label: "আবেদনের শেষ তারিখ", desc: "যেগুলো সেভ করেছ, ২ দিন আগে" },
  { key: "notices", label: "রেজাল্ট, রুটিন আর ফরম ফিলাপ", desc: "তোমার বর্ষ বা ক্লাসের নোটিশ এলে" },
  { key: "jobs", label: "নতুন চাকরি", desc: "শুক্রবারে একবার, যেগুলোতে তুমি আবেদন করতে পারবে" },
  { key: "books", label: "যে বই খুঁজছ", desc: "কেউ পোস্ট করলে সাথে সাথে" },
];

const AlertsForm = ({ board, email, onBack }: { board: Board; email: string; onBack: () => void }) => {
  const [alerts, setAlerts] = useState(board.alerts);
  const [emailOn, setEmailOn] = useState(board.emailOn);
  const [save, { isLoading }] = useSaveBoardAlertsMutation();

  const submit = async () => {
    try {
      await save({ alerts, emailOn }).unwrap();
      toast.success("সেভ হয়েছে");
      onBack();
    } catch (error) {
      toast.error(errorMessage(error, "সেভ করা গেল না। আবার চেষ্টা করো।"));
    }
  };

  return (
    <FormPage title="কখন জানাব?" desc="সব খবর এক মেইলে, দিনে একবার বিকেলে। শুধু খোঁজা বই পেলে আলাদা মেইল যায়।" onBack={onBack}>
      <div className={card}>
        <Switch label="ইমেইলে জানাও" desc={email} checked={emailOn} onChange={setEmailOn} />
      </div>
      <div className={`${card} mt-4`}>
        {ROWS.map((r) => (
          <Switch key={r.key} label={r.label} desc={r.desc} checked={emailOn && alerts[r.key]} disabled={!emailOn} onChange={(on) => setAlerts((a) => ({ ...a, [r.key]: on }))} />
        ))}
      </div>
      <button type="button" onClick={submit} disabled={isLoading} className={`${btn.primary} mt-5 min-h-12 w-full px-6 text-lg sm:w-auto`}>
        {isLoading ? "সেভ হচ্ছে..." : "সেভ করো"}
      </button>
    </FormPage>
  );
};

export default AlertsForm;
