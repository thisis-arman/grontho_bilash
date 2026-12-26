import { useState } from "react";
import { MapPin } from "lucide-react";
import AreaSelects from "../../components/AreaSelects";
import { Area, districtBn, setMyArea, upazilaBn, useMyArea } from "../../utils/area";

const linkButton =
  "inline-flex min-h-11 items-center rounded font-semibold text-stone-900 underline decoration-amber-500 decoration-2 underline-offset-4 hover:decoration-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500";

// Asks once where the shopper lives, so the closest books come first.
const MyAreaBar = ({
  hint = "তোমার কাছের বইগুলো আগে দেখাব, ডেলিভারি খরচ কম পড়বে।",
  action = "কাছের বই দেখাও",
}: {
  hint?: string;
  action?: string;
}) => {
  const home = useMyArea();
  const [draft, setDraft] = useState<Area | null>(null);
  const [open, setOpen] = useState(false);

  if (!home && !open) {
    return (
      <p className="mb-5 flex flex-wrap items-center gap-x-2 text-base text-stone-600">
        <span>
          <MapPin size={18} aria-hidden="true" className="mr-1.5 inline align-text-bottom text-stone-500" />{hint}</span>
        <button type="button" onClick={() => setOpen(true)} className={linkButton}>
          এলাকা সেট করো
        </button>
      </p>
    );
  }

  if (home && !open) {
    return (
      <p className="mb-5 flex flex-wrap items-center gap-x-2 text-base text-stone-600">
        <span>
          <MapPin size={18} aria-hidden="true" className="mr-1.5 inline align-text-bottom text-stone-500" />
          তোমার এলাকা: <strong className="font-semibold text-stone-900">{[upazilaBn(home), districtBn(home.district)].filter(Boolean).join(", ")}</strong>
        </span>
        <button
          type="button"
          onClick={() => {
            setDraft(home);
            setOpen(true);
          }}
          className={linkButton}
        >
          বদলাও
        </button>
      </p>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!draft) return;
        setMyArea(draft);
        setOpen(false);
      }}
      className="mb-6 rounded-2xl border border-stone-200 bg-white p-5"
      aria-labelledby="my-area-title"
    >
      <h2 id="my-area-title" className="font-display text-lg font-bold text-stone-900">তুমি কোথায় থাকো?</h2>
      <p className="mb-4 mt-0.5 text-base text-stone-600">{hint}</p>
      <AreaSelects id="my-area" value={draft} onChange={setDraft} />
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={!draft}
          className="h-11 rounded-xl bg-amber-400 px-5 text-base font-semibold text-stone-950 transition hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900 disabled:opacity-50"
        >
          {action}
        </button>
        {open && (
          <>
            <button type="button" onClick={() => setOpen(false)} className="h-11 rounded-xl border border-stone-200 px-4 text-base font-semibold text-stone-700">
              থাক
            </button>
            {home && <button
              type="button"
              onClick={() => {
                setMyArea(null);
                setDraft(null);
                setOpen(false);
              }}
              className="h-11 rounded-xl px-3 text-base font-semibold text-stone-600 hover:text-stone-900"
            >
              এলাকা মুছে ফেলো
            </button>}
          </>
        )}
      </div>
    </form>
  );
};

export default MyAreaBar;
