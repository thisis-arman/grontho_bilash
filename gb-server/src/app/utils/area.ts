import { DISTRICTS, DistrictRow } from "./areaData";

// Where a printed book is: always a district, usually an upazila too.
export interface IArea {
  division: string;
  district: string;
  upazila?: string;
}

const key = (value: unknown) =>
  String(value ?? "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/upazill?a/g, "")
    .replace(/(-| )s$/, " sadar")
    .replace(/[^a-z\u0980-\u09ff]/g, "");

const districtByKey = new Map<string, DistrictRow>();
for (const row of DISTRICTS) {
  districtByKey.set(key(row.name), row);
  districtByKey.set(key(row.bn), row);
}

// Older spellings people still type.
const OLD_NAMES: Record<string, string> = {
  Chittagong: "Chattogram",
  Comilla: "Cumilla",
  Jessore: "Jashore",
  Bogra: "Bogura",
  Barisal: "Barishal",
};
for (const [old, now] of Object.entries(OLD_NAMES)) {
  const row = districtByKey.get(key(now));
  if (row) districtByKey.set(key(old), row);
}

const findUpazila = (row: DistrictRow, value: unknown) => {
  const wanted = key(value);
  return wanted ? row.upazilas.find(([name, bn]) => key(name) === wanted || key(bn) === wanted) : undefined;
};

const toArea = (row: DistrictRow, upazila?: unknown): IArea => {
  const match = findUpazila(row, upazila);
  return { division: row.division, district: row.name, ...(match ? { upazila: match[0] } : {}) };
};

// Checks an area sent by the browser against the real list. The division
// always comes from the district.
export const cleanArea = (input: unknown): IArea | null => {
  const { district, upazila } = (input ?? {}) as { district?: unknown; upazila?: unknown };
  const row = districtByKey.get(key(district));
  return row ? toArea(row, upazila) : null;
};

// Reads the area out of an old free-text location, such as
// "Boro masjid, Sripur, Gazipur, Dhaka" (village, upazila, district,
// division) or just "Dhaka".
export const parseArea = (location?: string | null): IArea | null => {
  const parts = String(location ?? "")
    .split(/[,،]/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length >= 3) {
    const row = districtByKey.get(key(parts[parts.length - 2]));
    if (row && key(row.division) === key(parts[parts.length - 1])) return toArea(row, parts[parts.length - 3]);
  }
  for (let i = parts.length - 1; i >= 0; i--) {
    const row = districtByKey.get(key(parts[i]));
    if (row) return toArea(row, parts[i - 1]);
  }
  return null;
};

export const areaOf = (product: { area?: IArea | null; location?: string }): IArea | null =>
  product.area?.district ? product.area : parseArea(product.location);

const districtRow = (name?: string) => DISTRICTS.find((row) => row.name === name);
export const districtBn = (name?: string) => districtRow(name)?.bn ?? "";

// What shoppers see. The village or house a seller typed is left out.
export const areaText = (area: IArea | null) => {
  const row = districtRow(area?.district);
  if (!row) return "";
  const upazila = row.upazilas.find(([name]) => name === area?.upazila)?.[1];
  return [upazila, row.bn].filter(Boolean).join(", ");
};
