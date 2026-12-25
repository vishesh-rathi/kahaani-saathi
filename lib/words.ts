export const MAX_WORDS = 8;
/** A sentence slightly over the target reads better whole than cut in half. */
export const LONGEST_PAGE = 10;
export const MAX_PAGES = 10;

export interface PageDraft {
  /** Index of the answer this page came from. */
  answer: number;
  text: string;
}

/** Words without punctuation, in a form that can be compared. */
export function words(text: string): string[] {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\u200c\u200d\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

// Hindi "ना" is left out because it is usually a filler ("हम लोग ना...").
// Dropping one of these would reverse what the Storyteller said.
const NEGATIONS = new Set([
  "नहीं", "नही", "मत", "न", "नाही", "नको", "না", "নয়", "নি", "নেই", "નહીં", "નથી", "ના", "ਨਹੀਂ", "ਨਾ",
  "ନାହିଁ", "ନୁହେଁ", "இல்லை", "లేదు", "కాదు", "ಇಲ್ಲ", "ಅಲ್ಲ", "ഇല്ല", "അല്ല",
].map((w) => w.normalize("NFC")));

/**
 * True when the page uses only the Storyteller's words, in the order they were
 * said, and has not skipped a "not" along the way.
 */
export function isGrounded(page: string, transcript: string): boolean {
  const wanted = words(page);
  const said = words(transcript);
  if (wanted.length === 0) return false;

  for (let start = 0; start < said.length; start++) {
    if (said[start] !== wanted[0]) continue;
    let next = 1;
    let skippedNegation = false;
    let i = start + 1;
    for (; i < said.length && next < wanted.length; i++) {
      if (said[i] === wanted[next]) next++;
      else if (NEGATIONS.has(said[i])) skippedNegation = true;
    }
    if (next < wanted.length) return false;
    // "गया नहीं" puts the negation after the last word.
    const trailing = i < said.length && NEGATIONS.has(said[i]);
    if (!skippedNegation && !trailing) return true;
  }
  return false;
}

/** Cuts a transcript into pages without any AI. Used when the AI's pages fail the check. */
export function splitDirectly(transcripts: string[], limit = MAX_PAGES): PageDraft[] {
  const perAnswer = transcripts.map((transcript, answer) =>
    transcript
      .split(/[।॥.?!\n]+/)
      .map((sentence) => sentence.trim().split(/\s+/).filter(Boolean))
      .filter((sentence) => sentence.length > 0)
      .flatMap((sentence) => {
        const parts = Math.ceil(sentence.length / MAX_WORDS);
        const size = Math.ceil(sentence.length / parts);
        return Array.from({ length: parts }, (_, p) => ({
          answer,
          text: sentence.slice(p * size, (p + 1) * size).join(" "),
        }));
      }),
  );
  // Take pages from each answer in turn, so a long first answer cannot crowd out the ending.
  const kept = perAnswer.map(() => 0);
  let total = 0;
  for (let grew = true; grew && total < limit; ) {
    grew = false;
    for (let a = 0; a < perAnswer.length && total < limit; a++) {
      if (kept[a] < perAnswer[a].length) {
        kept[a]++;
        total++;
        grew = true;
      }
    }
  }
  return perAnswer.flatMap((pages, a) => pages.slice(0, kept[a]));
}

/** True when a new practice line uses only words that are already in the book. */
export function usesOnlyBookWords(line: string, pages: string[]): boolean {
  const known = new Set(pages.flatMap(words));
  const used = words(line);
  const same = used.join(" ");
  return (
    used.length >= 3 &&
    used.length <= MAX_WORDS &&
    used.every((w) => known.has(w)) &&
    // A piece of a page is something the child already knows by heart.
    pages.every((p) => !` ${words(p).join(" ")} `.includes(` ${same} `))
  );
}

/** Ends a page the way sentences end in that language, since speech arrives without punctuation. */
export function punctuate(text: string, lang: string): string {
  const trimmed = text.trim().replace(/[\s,;:–-]+$/, "");
  if (/[।॥.?!…]$/.test(trimmed)) return trimmed;
  return trimmed + (["hi", "bn", "or", "pa"].includes(lang) ? "।" : ".");
}

/** Every different word in a book, in order of first use. */
export function bookWords(book: { pages: { text: string }[]; newLines: string[] }): string[] {
  return [...new Set([...book.pages.map((p) => p.text), ...book.newLines].flatMap(words))];
}
