import { createContext, useContext } from "react";

// The admin area is in English, the student account in Bangla. The dashboard
// layout sets this, and the shared pieces (tables, dialogs, badges) follow it.
export type Lang = "en" | "bn";
export const DashLang = createContext<Lang>("bn");
export const useDashLang = () => useContext(DashLang);
