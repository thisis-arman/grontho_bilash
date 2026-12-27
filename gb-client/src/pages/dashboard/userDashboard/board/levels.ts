import type { Level } from "../../../../redux/features/board/boardApi";

export const LEVELS: { value: Level; label: string }[] = [
  { value: "ssc", label: "SSC" },
  { value: "hsc", label: "HSC" },
  { value: "madrasa", label: "দাখিল বা আলিম" },
  { value: "diploma", label: "ডিপ্লোমা" },
  { value: "honours", label: "অনার্স" },
  { value: "degree", label: "ডিগ্রি" },
  { value: "masters", label: "মাস্টার্স" },
  { value: "done", label: "পড়া শেষ" },
];
