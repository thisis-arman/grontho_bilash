import { useMemo, useState } from "react";
import ToolHeader from "./ToolHeader";
import { card, input, label } from "./toolStyles";

const AttendanceCalculator = () => {
  const [held, setHeld] = useState("");
  const [attended, setAttended] = useState("");
  const [required, setRequired] = useState("75");

  const result = useMemo(() => {
    if (held === "" || attended === "" || required === "") return null;

    const total = Number(held);
    const present = Number(attended);
    const need = Number(required);

    if (!Number.isInteger(total) || !Number.isInteger(present) || total <= 0 || present < 0) {
      return { kind: "invalid" as const, message: "ক্লাসের সংখ্যা ঠিকমতো দাও, যেমন 40।" };
    }
    if (present > total) {
      return { kind: "invalid" as const, message: "যত ক্লাস হয়েছে, তার চেয়ে বেশি ক্লাসে তো থাকা যায় না!" };
    }
    if (need <= 0 || need > 100) {
      return { kind: "invalid" as const, message: "পার্সেন্ট 1 থেকে 100 এর মধ্যে দাও।" };
    }

    const ratio = need / 100;
    const percent = (present / total) * 100;

    if (percent >= need) {
      // Largest m with present / (total + m) >= ratio.
      const canMiss = Math.floor(present / ratio - total + 1e-9);
      return { kind: "safe" as const, percent, canMiss };
    }
    if (need === 100) {
      return { kind: "unreachable" as const, percent };
    }
    // Smallest n with (present + n) / (total + n) >= ratio.
    const mustAttend = Math.ceil((ratio * total - present) / (1 - ratio) - 1e-9);
    return { kind: "short" as const, percent, mustAttend };
  }, [held, attended, required]);

  const percent = result && result.kind !== "invalid" ? result.percent : 0;
  const isSafe = result?.kind === "safe";

  return (
    <>
      <ToolHeader
        title="অ্যাটেনডেন্স ক্যালকুলেটর"
        desc="কয়টা ক্লাস হয়েছে আর কয়টায় ছিলে, দাও। আর কয়টা মিস দেওয়া যাবে, দেখে নাও।"
      />

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className={`${card} space-y-4`}>
          <label className="block">
            <span className={label}>মোট কয়টা ক্লাস হয়েছে?</span>
            <input type="number" inputMode="numeric" min={0} step={1} value={held} onChange={(e) => setHeld(e.target.value)} placeholder="যেমন 40" className={input} />
          </label>
          <label className="block">
            <span className={label}>তুমি কয়টায় ছিলে?</span>
            <input type="number" inputMode="numeric" min={0} step={1} value={attended} onChange={(e) => setAttended(e.target.value)} placeholder="যেমন 26" className={input} />
          </label>
          <label className="block">
            <span className={label}>কত পার্সেন্ট লাগে?</span>
            <input type="number" inputMode="decimal" min={1} max={100} step={1} value={required} onChange={(e) => setRequired(e.target.value)} className={input} />
            <span className="mt-1.5 block text-base text-stone-500">
              অনেক জায়গায় 75% লাগে। তোমার কলেজে আলাদা হলে বদলে নাও।
            </span>
          </label>
        </div>

        <div className={card} aria-live="polite">
          {!result ? (
            <p className="py-10 text-center text-stone-500">ক্লাসের সংখ্যা দাও, হিসাব এখানে দেখাবে।</p>
          ) : result.kind === "invalid" ? (
            <p className="py-10 text-center font-semibold text-red-600">{result.message}</p>
          ) : (
            <>
              <p className="text-base font-semibold text-stone-500">তোমার অ্যাটেনডেন্স</p>
              <p className={`mt-1 font-display text-5xl font-extrabold ${isSafe ? "text-emerald-600" : "text-red-600"}`}>
                {percent.toFixed(1)}%
              </p>

              <div className="relative mt-5 h-2.5 rounded-full bg-stone-100">
                <div
                  className={`h-full rounded-full ${isSafe ? "bg-emerald-500" : "bg-red-500"}`}
                  style={{ width: `${Math.min(100, percent)}%` }}
                />
                <span
                  aria-hidden="true"
                  className="absolute -top-1 h-[1.125rem] w-0.5 bg-stone-900"
                  style={{ left: `${Math.min(100, Number(required))}%` }}
                />
              </div>
              <p className="mt-2 text-base text-stone-500">কালো দাগটা {required}%</p>

              <p className="mt-5 text-lg font-semibold leading-relaxed text-stone-900">
                {result.kind === "safe" &&
                  (result.canMiss > 0
                    ? `চিন্তা নেই। টানা আরও ${result.canMiss}টা ক্লাস মিস দিলেও ${required}% থাকবে।`
                    : `একদম কিনারায় আছ! আর একটা মিস দিলেই ${required}% এর নিচে নেমে যাবে।`)}
                {result.kind === "short" &&
                  `${required}% করতে হলে সামনের ${result.mustAttend}টা ক্লাস টানা করতে হবে।`}
                {result.kind === "unreachable" &&
                  "একটা ক্লাস মিস হয়ে গেলে 100% আর হয় না।"}
              </p>
            </>
          )}
        </div>
      </div>
    </>
  );
};

export default AttendanceCalculator;
