import { useSyncExternalStore } from "react";
import { DISTRICTS, DIVISION_BN } from "./areaData";

// Where a printed book is. Names are the ones in areaData.ts.
export interface Area {
  division?: string;
  district: string;
  upazila?: string;
}

// Keep in sync with gb-server/src/app/modules/orders/order.quote.ts.
export const SHIPPING_RATES = { inside: 70, outside: 130 } as const;

const row = (district?: string) => DISTRICTS.find((d) => d.name === district);

export const districtBn = (district?: string) => row(district)?.bn ?? "";
export const divisionOf = (district?: string) => row(district)?.division ?? "";
export const divisionBn = (division?: string) => DIVISION_BN[division ?? ""] ?? "";
export const upazilasOf = (district?: string) => row(district)?.upazilas ?? [];
export const upazilaBn = (area?: Area | null) =>
  upazilasOf(area?.district).find(([name]) => name === area?.upazila)?.[1] ?? "";

// Districts in Bangla alphabetical order, for select boxes.
export const DISTRICT_OPTIONS = [...DISTRICTS].sort((a, b) => a.bn.localeCompare(b.bn, "bn"));

export const shippingBetween = (from?: Area | null, to?: Area | null) =>
  from && to && from.district === to.district ? SHIPPING_RATES.inside : SHIPPING_RATES.outside;

// How close a book is to the shopper, in words.
export const nearness = (book?: Area | null, home?: Area | null) => {
  if (!book || !home) return "";
  if (book.district === home.district) {
    return book.upazila && book.upazila === home.upazila ? "তোমার উপজেলায়" : "তোমার জেলায়";
  }
  return `${districtBn(book.district)} থেকে আসবে`;
};

// ── The shopper's own area, remembered on this device ───────────────────────

const KEY = "gb-my-area";
const listeners = new Set<() => void>();
let cache: { raw: string | null; area: Area | null } = { raw: null, area: null };

const read = (): Area | null => {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return cache.area;
  }
  if (raw === cache.raw) return cache.area;
  let area: Area | null = null;
  try {
    const saved = JSON.parse(raw ?? "null");
    if (row(saved?.district)) {
      const known = upazilasOf(saved.district).some(([name]) => name === saved.upazila);
      area = { division: divisionOf(saved.district), district: saved.district, ...(known ? { upazila: saved.upazila } : {}) };
    }
  } catch {
    // Damaged value: treat it as not chosen.
  }
  cache = { raw, area };
  return area;
};

export const setMyArea = (area: Area | null) => {
  const next = area ? { ...area, division: divisionOf(area.district) } : null;
  const raw = next ? JSON.stringify(next) : null;
  try {
    if (raw) localStorage.setItem(KEY, raw);
    else localStorage.removeItem(KEY);
    cache = { raw, area: next };
  } catch {
    // Private mode: keep it until the page closes.
    cache = { raw: cache.raw, area: next };
  }
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
};

export const useMyArea = () => useSyncExternalStore(subscribe, read, () => null);

export const getMyArea = read;
