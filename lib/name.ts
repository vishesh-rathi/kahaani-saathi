import type { LangCode } from "./languages";

/** The app's name as shown on screen. The only place it is written for the interface. */
export const appName = (lang?: LangCode) => (lang === "en" ? "Kahaani Saathi" : "कहानी साथी");
