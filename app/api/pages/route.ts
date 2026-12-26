import { guarded, needLanguage, needTexts, readJson } from "@/lib/guard";
import { askJson, describe } from "@/lib/sarvam";
import { isGrounded, LONGEST_PAGE, MAX_PAGES, MAX_WORDS, punctuate, splitDirectly, words, type PageDraft } from "@/lib/words";

export const maxDuration = 60;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["pages"],
  properties: { pages: { type: "array", items: { type: "string" } } },
};

export const POST = guarded(3, async (request) => {
  const body = await readJson(request);
  const lang = needLanguage(body.lang);
  const answers = needTexts(body.answers, 6, 2000);
  const limit = body.single === true ? 2 : MAX_PAGES;

  const system = `You turn a spoken ${lang.english} memory into pages of a first reading book.
Each page is one short sentence of 3 to ${MAX_WORDS} words that a 6-year-old can read. ${MAX_WORDS} words is a hard limit: count them.
You may ONLY delete words and cut long sentences. Copy every word you keep exactly as it was said, in the same order, in the same spelling and form.
Never add, replace, reorder, correct or translate a word. Keep dialect as it is. Never delete a word that means "not".
Leave out fillers, repeats, false starts, side remarks and a joining word at the start of a page. Every page must make sense when read in order.
At most ${limit} pages, in the order they were told, covering the beginning, middle and end.

Example, shown in English. Said: "so yes we you know used to climb the mango tree every day after school and one day the gardener he saw us"
Pages: "we used to climb the mango tree", "one day the gardener saw us"`;
  const user = answers.map((a, i) => `Answer ${i + 1}: ${a}`).join("\n");

  const reply = (pages: PageDraft[], source: "ai" | "direct") =>
    Response.json({ pages: pages.map((p) => ({ ...p, text: punctuate(p.text, lang.code) })), source });

  let best: PageDraft[] = [];
  let feedback = "";
  const deadline = Date.now() + 45_000;
  for (let attempt = 0; attempt < 2; attempt++) {
    const seconds = Math.min(30, Math.floor((deadline - Date.now()) / 1000));
    if (seconds < 8) break;
    try {
      const made = await askJson<{ pages: string[] }>(system, user + feedback, SCHEMA, { seconds });
      const { pages, rejected } = check(made.pages, answers, limit);
      if (rejected.length === 0 && covers(pages, answers)) return reply(pages, "ai");
      if (pages.length > best.length) best = pages;
      feedback = rejected.length
        ? `\n\nThese pages broke the rules by changing, adding or reordering words, or by being longer than ${MAX_WORDS} words. Fix them:\n${rejected.map((r) => `- ${r}`).join("\n")}`
        : "\n\nInclude at least one page from every answer.";
    } catch (error) {
      console.warn("pages attempt failed:", describe(error));
    }
  }

  // Keep the checked pages only if they still cover every answer; otherwise cut the transcript itself.
  if (covers(best, answers)) return reply(best, "ai");
  return reply(splitDirectly(answers, limit), "direct");
});

/** Matches each page to the answer it came from, in order. Long pages are split; pages with changed words are rejected. */
function check(texts: string[], answers: string[], limit: number) {
  const pages: PageDraft[] = [];
  const rejected: string[] = [];
  let from = 0;
  for (const text of texts.map((t) => t.trim()).filter(Boolean)) {
    const answer = answers.findIndex((a, i) => i >= from && isGrounded(text, a));
    if (answer === -1) {
      rejected.push(text);
      continue;
    }
    from = answer;
    if (words(text).length <= LONGEST_PAGE) pages.push({ answer, text });
    else {
      rejected.push(text);
      pages.push(...splitDirectly([text]).map((p) => ({ ...p, answer })));
    }
  }
  return { pages: pages.slice(0, limit), rejected };
}

function covers(pages: PageDraft[], answers: string[]): boolean {
  return answers.every((_, i) => pages.some((p) => p.answer === i));
}
