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
    .replace(/’/g, "'")
    // The mark in "don't" is part of the word; one around a word is not.
    .replace(/(?!(?<=\p{Script=Latin})'(?=\p{Script=Latin}))[^\p{L}\p{M}\p{N}\u200c\u200d\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

// Hindi "ना" is left out because it is usually a filler ("हम लोग ना...").
// Dropping one of these would reverse what the Storyteller said.
const NEGATIONS = new Set([
  "नहीं", "नही", "मत", "न", "नाही", "नको", "না", "নয়", "নি", "নেই", "નહીં", "નથી", "ના", "ਨਹੀਂ", "ਨਾ",
  "ନାହିଁ", "ନୁହେଁ", "இல்லை", "లేదు", "కాదు", "ಇಲ್ಲ", "ಅಲ್ಲ", "ഇല്ല", "അല്ല",
  "not", "never", "no", "cannot", "nobody", "nothing", "without",
].map((w) => w.normalize("NFC")));
const isNegation = (word: string) => NEGATIONS.has(word) || word.endsWith("n't");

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
      else if (isNegation(said[i])) skippedNegation = true;
    }
    if (next < wanted.length) return false;
    // "गया नहीं" puts the negation after the last word.
    const trailing = i < said.length && isNegation(said[i]);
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
  let trimmed = text.trim().replace(/[\s,;:–-]+$/, "");
  if (lang === "en") trimmed = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  if (/[।॥.?!…]$/.test(trimmed)) return trimmed;
  return trimmed + (["hi", "bn", "or", "pa"].includes(lang) ? "।" : ".");
}

/** Every different word in a book, in order of first use. */
export function bookWords(book: { pages: { text: string }[]; newLines: string[] }): string[] {
  return [...new Set([...book.pages.map((p) => p.text), ...book.newLines].flatMap(words))];
}

/** Cuts printed text into short pages, keeping every word and mark as it is on paper. */
export function splitPrinted(blocks: string[]): string[] {
  return blocks.flatMap((block) => {
    const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);
    // Poems often have no full stops, so each line stands on its own.
    const isVerse = lines.length > 1 && !/[।॥.?!]/.test(block);
    const texts = isVerse ? lines : [lines.reduce((all, line) => (/\p{L}[\p{M}]*-$/u.test(all) ? all + line : `${all} ${line}`), "").trim()];
    return texts.flatMap(printedSentences).flatMap(halve);
  });
}

function printedSentences(text: string): string[] {
  const parts = text.match(/[^।॥.?!]+[।॥.?!]*["'”’)\]]*|[।॥.?!]+/gu) ?? [];
  const sentences: string[] = [];
  let lead = ""; // "1." or a stray mark belongs to the sentence after it.
  for (const part of parts) {
    if (/(?:^|[\s"'“‘(])(?:Mr|Mrs|Ms|Dr|St|Prof|Shri|Smt|[A-Z])\.$/.test(part)) lead += part; // A short form, not an ending.
    else if (!lead && sentences.length && /^\s*[a-z]/.test(part)) sentences[sentences.length - 1] += part.trimEnd(); // "Stop!" he said.
    else if (/\p{L}/u.test(part)) {
      sentences.push((lead + part).trim());
      lead = "";
    } else lead += part;
  }
  if (lead.trim() && sentences.length) sentences[sentences.length - 1] += lead.trimEnd();
  else if (/\p{L}/u.test(lead)) sentences.push(lead.trim());
  return sentences;
}

/** Cuts a long sentence near its middle, at a comma if there is one close by. */
function halve(sentence: string): string[] {
  const all = sentence.split(/\s+/);
  if (all.length <= LONGEST_PAGE) return [sentence];
  const middle = all.length / 2;
  const cost = (i: number) => Math.abs(i - middle) - (/[,;:–-]$/.test(all[i - 1]) ? all.length / 4 : 0);
  let cut = Math.floor(middle);
  for (let i = 4; i <= all.length - 4; i++) if (cost(i) < cost(cut)) cut = i;
  return [all.slice(0, cut).join(" "), all.slice(cut).join(" ")].flatMap(halve);
}

/** The lines of text inside an HTML table, in reading order. */
export function tableLines(html: string): string[] {
  const marks: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };
  return html
    .replace(/\s+/g, " ")
    .replace(/<br\s*\/?>|<\/t[dhr]>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#39|amp|lt|gt|quot|nbsp);/g, (_, name: string) => marks[name])
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}
