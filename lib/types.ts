import type { LangCode } from "./languages";

export interface Page {
  id: string;
  text: string;
  /** Which of the Storyteller's answers this page came from. */
  answer: number;
}

/** When a page the child has read should come back. */
export interface Practice {
  /** 0 after a stumble; higher after each clean reading that was due. */
  step: number;
  /** Local dates (YYYY-MM-DD). */
  due: string;
  seen: string;
  /** Words the child needed help with. */
  words: string[];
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
  /** Plans by page or new-line id. */
  practice?: Record<string, Practice>;
  sample?: boolean;
  /** Made from a photo of a printed page, not from a story someone told. */
  photo?: boolean;
}
