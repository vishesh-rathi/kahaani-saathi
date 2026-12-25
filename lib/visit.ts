import { isHard } from "./practice";
import type { Book, Page } from "./types";

/** Today in the family's own time zone, as YYYY-MM-DD. */
export function today(): string {
  return new Date().toLocaleDateString("en-CA");
}

/** Bhulakkad wakes the day after the book was finished, then once a day. */
export function isAwake(book: Book): boolean {
  if (!book.finishedOn) return false;
  return (book.lastVisitOn ?? book.finishedOn) < today();
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Two pages to forget: never the first, not last time's if there is a choice, and hard ones before easy ones. */
export function pickForgotten(book: Book): string[] {
  const candidates = book.pages.slice(1);
  const unused = shuffle(candidates.filter((p) => !book.lastForgotten.includes(p.id)));
  const fresh = [...unused.filter((p) => isHard(book, p.id)), ...unused.filter((p) => !isHard(book, p.id))];
  const stale = shuffle(candidates.filter((p) => book.lastForgotten.includes(p.id)));
  return [...fresh, ...stale].slice(0, 2).map((p) => p.id);
}

/** The forgotten page and two others, in random order. */
export function choicesFor(book: Book, page: Page): Page[] {
  return shuffle([page, ...shuffle(book.pages.filter((p) => p.text !== page.text)).slice(0, 2)]);
}
