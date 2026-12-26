import { guarded, needLanguage, needTexts, readJson } from "@/lib/guard";
import type { Language } from "@/lib/languages";
import { ask, rate } from "@/lib/sarvam";
import { punctuate, usesOnlyBookWords, words } from "@/lib/words";

export const maxDuration = 60;

const SENSE = 0.8;
const MISTAKES = 0.35;
const ENOUGH = 3;

export const POST = guarded(5, async (request) => {
  const body = await readJson(request);
  const lang = needLanguage(body.lang);
  const pages = needTexts(body.pages, 20, 300);

  // The checks throw most lines away, so a book that ends up short gets a second go.
  const lines: string[] = [];
  for (let round = 0; round < 2 && lines.length < ENOUGH; round++) {
    try {
      for (const line of await writeLines(lang, pages)) if (!lines.some((other) => alike(line, other))) lines.push(line);
    } catch (error) {
      if (lines.length === 0) throw error;
    }
  }
  return Response.json({ lines: lines.slice(0, 4).map((line) => punctuate(line, lang.code)) });
});

/** One round: write many lines, then keep only those that pass every check, best first. */
async function writeLines(lang: Language, pages: string[]): Promise<string[]> {
  const system = `Write 12 new short ${lang.english} sentences for a 6-year-old, made only from the words of the book below.
Join the subject of one sentence to the action of another, so a different person does it or it happens somewhere else.
Use no word that is not in the book and do not change the form of any word. Every sentence is complete, correct ${lang.english}, 3 to 7 words long and kind.
Never repeat a sentence from the book. Write one sentence per line and nothing else.`;

  // Three quick tries give enough variety to throw most of it away.
  const tries = await Promise.allSettled(
    [0.5, 0.8, 1].map((temperature) => ask(system, pages.join("\n"), { seconds: 15, maxTokens: 700, temperature, retries: 1 })),
  );
  const candidates = new Map<string, string>();
  for (const reply of tries) {
    if (reply.status !== "fulfilled") continue;
    for (const raw of reply.value.split("\n")) {
      const line = raw.replace(/^[\s\d.)*-]+/, "").trim();
      if (usesOnlyBookWords(line, pages)) candidates.set(words(line).join(" "), line);
    }
  }
  const checked = await correct([...candidates.values()].slice(0, 40), lang.english, pages);
  if (checked.length === 0) return [];

  // Two separate looks: one for sense, one hunting for mistakes.
  const [sense, mistakes] = await Promise.all([
    rate(checked, (line) => `Is this one complete ${lang.english} sentence that makes sense on its own to a young child? "${line}"`),
    rate(
      checked,
      (line) =>
        `Would a strict ${lang.english} school teacher mark any mistake in "${line}", such as a missing or wrong case marker or postposition, a verb that does not agree with its subject or object in gender, number, person or respect, two sentences run together, or wrong word order?`,
    ),
  ]);
  const best = checked
    .map((line, i) => ({ line, score: sense[i] - mistakes[i], fine: sense[i] >= SENSE && mistakes[i] <= MISTAKES }))
    .filter((l) => l.fine)
    .sort((a, b) => b.score - a.score)
    // Nearly the same line twice is dull to read.
    .filter((l, i, all) => all.slice(0, i).every((other) => !alike(l.line, other.line)));
  // The teacher reads a short list more carefully than a long one, so the best few are read again.
  const shortlist = best.slice(0, 8).map((l) => l.line);
  const again = await teacher(shortlist, lang.english);
  const lines = shortlist.filter((line, i) => same(line, again[i]));
  return lines;
}

const same = (a: string, b = "") => words(a).join(" ") === words(b).join(" ");

/** The lines a strict teacher would leave alone, and the teacher's own version of the others if it uses only the book's words. */
async function correct(lines: string[], language: string, pages: string[]): Promise<string[]> {
  const corrected = await teacher(lines, language);
  const kept = lines.flatMap((line, i) => {
    const fixed = corrected[i];
    if (!fixed) return [];
    if (same(line, fixed)) return [line];
    return usesOnlyBookWords(fixed, pages) ? [fixed] : [];
  });
  return [...new Map(kept.map((line) => [words(line).join(" "), line])).values()];
}

/** Each line as a teacher would correct it, in the same order. A line the teacher skipped is left out. */
async function teacher(lines: string[], language: string): Promise<(string | undefined)[]> {
  if (lines.length === 0) return [];
  const reply = await ask(
    `You are a strict ${language} school teacher. For each numbered ${language} sentence, write the same number and the sentence with its grammar corrected: missing or extra case markers, verb agreement in gender, number and person, ${language === "English" ? "articles, tense, " : ""}and word order. If it is already correct, copy it exactly. Change nothing else and explain nothing.`,
    lines.map((line, i) => `${i + 1}. ${line}`).join("\n"),
    { seconds: 20, maxTokens: 2400, temperature: 0, retries: 2 },
  );
  const corrected: (string | undefined)[] = lines.map(() => undefined);
  for (const [, number, text] of reply.matchAll(/^\s*(\d+)[.)]\s*(.+)$/gm)) corrected[Number(number) - 1] = text.trim();
  return corrected.slice(0, lines.length);
}

/** True when one line has all the words of the other. */
function alike(a: string, b: string): boolean {
  const [short, long] = [words(a), words(b)].sort((x, y) => x.length - y.length);
  return short.every((w) => long.includes(w));
}
