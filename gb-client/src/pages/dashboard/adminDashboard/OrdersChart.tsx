import { useMemo, useState } from "react";
import { money, Panel } from "../../../components/dashboard/ui";

type Range = "days" | "weeks" | "months";
const RANGES: { value: Range; label: string; unit: string }[] = [
  { value: "days", label: "30 days", unit: "day" },
  { value: "weeks", label: "12 weeks", unit: "week" },
  { value: "months", label: "12 months", unit: "month" },
];

interface Bucket {
  start: Date;
  end: Date;
  orders: number;
  value: number;
}

const short = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const name = (b: Bucket, range: Range) =>
  range === "months"
    ? b.start.toLocaleDateString("en-GB", { month: "long", year: "numeric" })
    : range === "weeks"
      ? `${short(b.start)} to ${short(new Date(b.end.getFullYear(), b.end.getMonth(), b.end.getDate() - 1))}`
      : short(b.start);
const tick = (b: Bucket, range: Range) => (range === "months" ? b.start.toLocaleDateString("en-GB", { month: "short" }) : short(b.start));

const emptyBuckets = (range: Range): Bucket[] => {
  const now = new Date();
  const [y, m, d] = [now.getFullYear(), now.getMonth(), now.getDate()];
  const length = range === "days" ? 30 : 12;
  return Array.from({ length }, (_, i) => {
    const back = length - 1 - i;
    // The last bar always ends today.
    const [start, end] =
      range === "months"
        ? [new Date(y, m - back, 1), new Date(y, m - back + 1, 1)]
        : range === "weeks"
          ? [new Date(y, m, d - back * 7 - 6), new Date(y, m, d - back * 7 + 1)]
          : [new Date(y, m, d - back), new Date(y, m, d - back + 1)];
    return { start, end, orders: 0, value: 0 };
  });
};

// Round top line for the scale: 1, 2, 5, 10, 20, 50…
const niceTop = (max: number) => {
  if (max <= 4) return 4;
  const power = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 5, 10].map((n) => n * power).find((n) => n >= max)!;
};

const OrdersChart = ({ orders }: { orders: { createdAt: string; orderStatus: string; totalAmount: number }[] }) => {
  const [range, setRange] = useState<Range>("weeks");
  const [active, setActive] = useState<number | null>(null);

  const buckets = useMemo(() => {
    const list = emptyBuckets(range);
    for (const order of orders) {
      const at = new Date(order.createdAt);
      const bucket = list.find((b) => at >= b.start && at < b.end);
      if (!bucket) continue;
      bucket.orders += 1;
      if (order.orderStatus !== "cancelled") bucket.value += order.totalAmount ?? 0;
    }
    return list;
  }, [orders, range]);

  const top = niceTop(Math.max(...buckets.map((b) => b.orders)));
  const total = buckets.reduce((sum, b) => sum + b.orders, 0);
  const value = buckets.reduce((sum, b) => sum + b.value, 0);
  const shown = active === null ? null : buckets[active];
  const every = range === "days" ? 7 : range === "weeks" ? 3 : 2;

  return (
    <Panel
      title="Orders over time"
      action={
        <div role="group" aria-label="Period" className="flex rounded-lg bg-stone-100 p-0.5">
          {RANGES.map((r) => (
            <button
              key={r.value}
              type="button"
              aria-pressed={range === r.value}
              onClick={() => {
                setRange(r.value);
                setActive(null);
              }}
              className={`min-h-10 whitespace-nowrap rounded-md px-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 sm:px-3 ${range === r.value ? "bg-white text-stone-900 ring-1 ring-stone-200" : "text-stone-600 hover:text-stone-900"}`}
            >
              {r.label}
            </button>
          ))}
        </div>
      }
    >
      {/* One line that explains the whole period, or the bar being pointed at. */}
      <p className="mb-4 text-base text-stone-600">
        <span className="font-semibold tabular-nums text-stone-900">{shown ? shown.orders : total}</span> order{(shown ? shown.orders : total) === 1 ? "" : "s"},{" "}
        <span className="tabular-nums">{money(shown ? shown.value : value)}</span>
        <span>{shown ? `, ${name(shown, range)}` : `, last ${RANGES.find((r) => r.value === range)!.label}`}</span>
      </p>
      <div className="relative ml-7 h-44" onMouseLeave={() => setActive(null)}>
        {[1, 0.5, 0].map((at) => (
          <div key={at} aria-hidden="true" className="absolute inset-x-0 border-t border-stone-200" style={{ bottom: `${at * 100}%` }}>
            <span className="absolute right-full top-0 -translate-y-1/2 pr-2 text-sm tabular-nums text-stone-600">{top * at}</span>
          </div>
        ))}
        <div className="absolute inset-0 flex">
          {buckets.map((b, i) => (
            <button
              key={b.start.getTime()}
              type="button"
              tabIndex={i === (active ?? buckets.length - 1) ? 0 : -1}
              aria-label={`${name(b, range)}: ${b.orders} orders, ${money(b.value)}`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              onClick={() => setActive(i)}
              onKeyDown={(e) => {
                const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                const next = step && (step > 0 ? e.currentTarget.nextElementSibling : e.currentTarget.previousElementSibling);
                if (next instanceof HTMLElement) next.focus();
              }}
              className={`flex h-full min-w-0 flex-1 items-end justify-center rounded-sm px-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${active === i ? "bg-stone-100" : ""}`}
            >
              <span className={`w-full max-w-[1.5rem] rounded-t bg-amber-600 ${b.orders ? "min-h-[3px]" : ""}`} style={{ height: `${(b.orders / top) * 100}%` }} />
            </button>
          ))}
        </div>
      </div>
      <div aria-hidden="true" className="ml-7 mt-2 flex text-sm text-stone-600">
        {buckets.map((b, i) => (
          <span key={b.start.getTime()} className="relative h-5 min-w-0 flex-1">
            {(buckets.length - 1 - i) % every === 0 && (
              <span className={`absolute top-0 whitespace-nowrap ${i === buckets.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2"}`}>{tick(b, range)}</span>
            )}
          </span>
        ))}
      </div>
    </Panel>
  );
};

export default OrdersChart;
