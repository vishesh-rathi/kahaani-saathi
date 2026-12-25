import { guarded, needLanguage, needTexts, readJson } from "@/lib/guard";
import { ask, rate } from "@/lib/sarvam";
import { punctuate, usesOnlyBookWords, words } from "@/lib/words";

export const maxDuration = 60;

const GOOD_ENOUGH = 0.75;

export const POST = guarded(async (request) => {
  const body = await readJson(request);
  const lang = needLanguage(body.lang);
  const pages = needTexts(body.pages, 20, 300);

  const system = `Write 12 new short ${lang.english} sentences for a 6-year-old, made only from the words of the book below.
Join the subject of one sentence to the action of another, so a different person does it or it happens somewhere else.
Use no word that is not in the book and do not change the form of any word. Every sentence is complete, correct ${lang.english}, 3 to 7 words long and kind.
Never repeat a sentence from the book. Write one sentence per line and nothing else.`;

  // Three quick tries give enough variety to throw most of it away.
  const tries = await Promise.allSettled(
    [0.5, 0.8, 1].map((temperature) => ask(system, pages.join("\n"), { seconds: 15, maxTokens: 700, temperature })),
  );
  const candidates = new Map<string, string>();
  for (const reply of tries) {
    if (reply.status !== "fulfilled") continue;
    for (const raw of reply.value.split("\n")) {
      const line = raw.replace(/^[\s\d.)*-]+/, "").trim();
      if (usesOnlyBookWords(line, pages)) candidates.set(words(line).join(" "), line);
    }
  }
  const lines = [...candidates.values()].slice(0, 30);
  if (lines.length === 0) return Response.json({ lines: [] });

  const scores = await rate(
    lines,
    (line) => `Is this a complete, grammatically correct ${lang.english} sentence that makes sense on its own? "${line}"`,
  );
  const best = lines
    .map((line, i) => ({ line, score: scores[i] }))
    .filter((l) => l.score >= GOOD_ENOUGH)
    .sort((a, b) => b.score - a.score);
  return Response.json({ lines: best.slice(0, 4).map((l) => punctuate(l.line, lang.code)) });
});
