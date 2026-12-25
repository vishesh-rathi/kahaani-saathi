import type { LangCode } from "./languages";

export interface Page {
  id: string;
  text: string;
  /** Which of the Storyteller's answers this page came from. */
  answer: number;
}

export interface Book {
  id: string;
  lang: LangCode;
  createdAt: number;
  pages: Page[];
  newLines: string[];
  /** How many of the Storyteller's recordings are saved. */
  recordings: number;
  /** Set once the Storyteller has approved every page. */
  approved?: boolean;
  /** Local dates (YYYY-MM-DD). */
  finishedOn?: string;
  lastVisitOn?: string;
  lastForgotten: string[];
  sample?: boolean;
}
