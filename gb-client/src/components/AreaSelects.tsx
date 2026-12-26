import { Area, DISTRICT_OPTIONS, divisionOf, upazilasOf } from "../utils/area";

const base =
  "block h-11 w-full cursor-pointer rounded-xl border bg-white px-3 text-base text-stone-900 transition focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-200 disabled:cursor-not-allowed disabled:opacity-60";

// District, then upazila. The division follows from the district, so nobody
// has to pick it.
const AreaSelects = ({
  id,
  value,
  onChange,
  upazilaOptional = true,
  error,
}: {
  id: string;
  value: Area | null;
  onChange: (area: Area | null) => void;
  upazilaOptional?: boolean;
  error?: boolean;
}) => (
  <div className="grid grid-cols-2 gap-3">
    <div>
      <label htmlFor={`${id}-district`} className="mb-1.5 block text-base font-semibold text-stone-700">জেলা</label>
      <select
        id={`${id}-district`}
        value={value?.district ?? ""}
        aria-invalid={error && !value}
        onChange={(e) =>
          onChange(e.target.value ? { division: divisionOf(e.target.value), district: e.target.value } : null)
        }
        className={`${base} ${error && !value ? "border-red-400" : "border-stone-200"}`}
      >
        <option value="">জেলা বেছে নাও</option>
        {DISTRICT_OPTIONS.map((d) => (
          <option key={d.name} value={d.name}>{d.bn}</option>
        ))}
      </select>
    </div>
    <div>
      <label htmlFor={`${id}-upazila`} className="mb-1.5 block text-base font-semibold text-stone-700">
        উপজেলা
      </label>
      <select
        id={`${id}-upazila`}
        value={value?.upazila ?? ""}
        disabled={!value}
        onChange={(e) => {
          if (!value) return;
          const { division, district } = value;
          onChange({ division, district, ...(e.target.value ? { upazila: e.target.value } : {}) });
        }}
        className={`${base} border-stone-200`}
      >
        <option value="">{upazilaOptional ? "যেকোনো উপজেলা" : "উপজেলা বেছে নাও"}</option>
        {upazilasOf(value?.district).map(([name, bn]) => (
          <option key={name} value={name}>{bn}</option>
        ))}
      </select>
    </div>
  </div>
);

export default AreaSelects;
