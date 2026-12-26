import { useMemo, useState } from "react";
import ToolHeader from "./ToolHeader";
import { card, input, label } from "./toolStyles";
import { bnNumber } from "../../i18n/labels";

// Age on a given date (e.g. the date a job circular counts age from), and
// whether it is within the circular's age limit. Job circulars in Bangladesh
// state the limit and the reference date; both are entered here, so no rule
// is assumed.

// The date in Bangladesh, not in UTC (which is still yesterday until 6 am).
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });

const parse = (value: string) => {
  const [y, m, d] = value.split("-").map(Number);
  return y && m && d ? new Date(Date.UTC(y, m - 1, d)) : null;
};

// The same day so many months later; the last day when that month is shorter.
const addMonths = (date: Date, count: number) => {
  const first = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + count, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return first;
};

// Calendar difference in years, months and days.
const ageOn = (birth: Date, on: Date) => {
  let total = (on.getUTCFullYear() - birth.getUTCFullYear()) * 12 + on.getUTCMonth() - birth.getUTCMonth();
  if (addMonths(birth, total) > on) total -= 1;
  const days = Math.round((on.getTime() - addMonths(birth, total).getTime()) / 86400000);
  return { years: Math.floor(total / 12), months: total % 12, days };
};

const formatDate = (date: Date) =>
  date.toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const AgeCalculator = () => {
  const [birth, setBirth] = useState("");
  const [onDate, setOnDate] = useState(today);
  const [limit, setLimit] = useState("");

  const result = useMemo(() => {
    const b = parse(birth);
    const o = parse(onDate);
    if (!b || !o) return null;
    if (b > o) return { error: "জন্ম তারিখটা পরের তারিখ হয়ে গেছে। আরেকবার দেখো।" };
    const age = ageOn(b, o);
    const max = Number(limit);
    let eligibility: null | { ok: boolean; turns: Date; reached: boolean } = null;
    if (limit !== "" && max > 0) {
      const turns = new Date(Date.UTC(b.getUTCFullYear() + max, b.getUTCMonth(), b.getUTCDate()));
      // Within the limit up to and including the day the age limit is reached.
      eligibility = { ok: o <= turns, turns, reached: o >= turns };
    }
    return { age, eligibility };
  }, [birth, onDate, limit]);

  return (
    <>
      <ToolHeader
        title="চাকরির বয়স ক্যালকুলেটর"
        desc="সার্কুলারের তারিখে তোমার বয়স কত হয়? অ্যাপ্লাই করার বয়স আছে কিনা দেখে নাও।"
      />

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className={`${card} space-y-4`}>
          <label className="block">
            <span className={label}>তোমার জন্ম তারিখ</span>
            <input type="date" value={birth} max={today()} onChange={(e) => setBirth(e.target.value)} className={`${input} h-12 text-base`} />
          </label>
          <label className="block">
            <span className={label}>কোন তারিখের বয়স?</span>
            <input type="date" value={onDate} onChange={(e) => setOnDate(e.target.value)} className={`${input} h-12 text-base`} />
            <span className="mt-1.5 block text-base text-stone-500">বয়স কোন তারিখে ধরা হবে, সার্কুলারেই লেখা থাকে।</span>
          </label>
          <label className="block">
            <span className={label}>সর্বোচ্চ কত বছর চেয়েছে? (না দিলেও চলবে)</span>
            <input type="number" inputMode="numeric" min={1} max={99} value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="যেমন 30" className={`${input} h-12 text-base`} />
          </label>
        </div>

        <div className={card} aria-live="polite">
          {!result ? (
            <p className="py-12 text-center text-stone-500">জন্ম তারিখ দাও, এখানে বয়স দেখাবে।</p>
          ) : "error" in result ? (
            <p className="py-12 text-center font-semibold text-red-600">{result.error}</p>
          ) : (
            <div className="py-4 text-center">
              <p className="text-base font-semibold text-stone-500">তোমার বয়স</p>
              <p className="mt-3 flex items-end justify-center gap-4">
                {[
                  [result.age.years, "বছর"],
                  [result.age.months, "মাস"],
                  [result.age.days, "দিন"],
                ].map(([n, unit]) => (
                  <span key={unit as string} className="flex flex-col items-center">
                    <span className="font-display text-5xl font-bold text-stone-900">{bnNumber(n as number)}</span>
                    <span className="text-base text-stone-500">{unit}</span>
                  </span>
                ))}
              </p>
              {result.eligibility && (
                <div className={`mt-6 rounded-xl p-4 text-left text-base leading-relaxed ${result.eligibility.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
                  <p className="font-semibold">{result.eligibility.ok ? "বয়স ঠিক আছে, অ্যাপ্লাই করতে পারবে" : "বয়স পার হয়ে গেছে"}</p>
                  <p className="mt-1">
                    তোমার {bnNumber(limit)} বছর {result.eligibility.reached ? "হয়েছে" : "হবে"} {formatDate(result.eligibility.turns)}।
                  </p>
                </div>
              )}
              <p className="mt-5 text-base leading-relaxed text-stone-500">
                কোটা থাকলে বয়সের নিয়ম আলাদা হতে পারে। অ্যাপ্লাই করার আগে সার্কুলার দেখে নিও।
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default AgeCalculator;
