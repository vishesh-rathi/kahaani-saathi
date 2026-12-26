import type { Book, Practice } from "./types";

// Every page a child has read comes back later, sooner if it was hard.
/** Days until a page returns: after a stumble, then after each clean reading. */
const GAPS = [1, 3, 7, 14];
const PAGES_A_DAY = 6;
/** Hard words shown on their own before their page. */
const WORDS_A_PAGE = 2;

export interface ReadingItem {
  key: string;
  book: Book;
  id: string;
  text: string;
  kind: "page" | "new" | "word";
  /** The recording this page came from, if any. */
  answer: number;
}

/** What happened while the child read one item. */
export interface Attempt {
  /** The adult asked for it again, or the child needed help with a word. */
  stumbled: boolean;
  words: string[];
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d + days).toLocaleDateString("en-CA");
}

/** A book's pages, then its new lines. */
export function readingItems(book: Book): ReadingItem[] {
  return [
    ...book.pages.map((p) => ({ key: `${book.id}/${p.id}`, book, id: p.id, text: p.text, kind: "page" as const, answer: p.answer })),
    ...book.newLines.map((text, i) => ({ key: `${book.id}/n${i}`, book, id: `n${i}`, text, kind: "new" as const, answer: -1 })),
  ];
}

/** When a page should return, given how it went on `date`. */
export function reschedule(before: Practice | undefined, attempt: Attempt, date: string): Practice {
  if (attempt.stumbled) {
    const words = [...new Set([...attempt.words, ...(before?.words ?? [])])].slice(0, WORDS_A_PAGE);
    return { step: 0, due: addDays(date, GAPS[0]), seen: date, words };
  }
  if (!before) return { step: 1, due: addDays(date, GAPS[1]), seen: date, words: [] };
  // Reading it well again before it was due proves little, so the plan stays.
  if (date < before.due) return { ...before, seen: date };
  const step = Math.min(before.step + 1, GAPS.length - 1);
  return { step, due: addDays(date, GAPS[step]), seen: date, words: [] };
}

export const isHard = (book: Book, id: string) => book.practice?.[id]?.step === 0;

/** Today's pages: hard ones first, then whichever is due soonest. */
export function pickDaily(books: Book[], date: string): ReadingItem[] {
  return books
    .flatMap((book) =>
      readingItems(book).flatMap((item) => {
        // Books finished before practice was added have no plan yet.
        const plan = book.practice?.[item.id] ?? (book.finishedOn ? { step: 1, due: book.finishedOn, seen: book.finishedOn, words: [] } : undefined);
        return plan ? [{ item, plan }] : [];
      }),
    )
    .sort((a, b) => rank(a.plan, date) - rank(b.plan, date) || a.plan.due.localeCompare(b.plan.due) || a.plan.seen.localeCompare(b.plan.seen))
    .slice(0, PAGES_A_DAY)
    .flatMap(({ item, plan }) => [
      ...plan.words.map((word) => ({ ...item, key: `${item.key}/${word}`, text: word, kind: "word" as const, answer: -1 })),
      item,
    ]);
}

const CHECK_ITEMS = 5;
export const FEWEST_TO_CHECK = 3;

/** Lines for a quick check: ones already read, but not today if there is a choice. Hard ones first, then those not seen for longest. */
export function pickCheck(books: Book[], date: string): ReadingItem[] {
  return books
    .flatMap((book) => readingItems(book).flatMap((item) => (book.practice?.[item.id] ? [{ item, plan: book.practice[item.id] }] : [])))
    .sort(
      (a, b) =>
        Number(a.plan.seen === date) - Number(b.plan.seen === date) ||
        Number(b.plan.step === 0) - Number(a.plan.step === 0) ||
        a.plan.seen.localeCompare(b.plan.seen),
    )
    .slice(0, CHECK_ITEMS)
    .map(({ item }) => item);
}

const rank = (plan: Practice, date: string) => (plan.due > date ? 2 : plan.step === 0 ? 0 : 1);

/** Where to carry on in a book that was left halfway. */
export function firstUnread(book: Book): number {
  return book.finishedOn ? 0 : Math.max(0, readingItems(book).findIndex((item) => !book.practice?.[item.id]));
}
