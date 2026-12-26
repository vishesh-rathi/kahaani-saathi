import { guarded, needImage, needLanguage } from "@/lib/guard";
import { languageOfText } from "@/lib/languages";
import { describe, rate, readPhoto } from "@/lib/sarvam";
import { splitPrinted, tableLines } from "@/lib/words";

export const maxDuration = 60;

// Parts of a page that are not there to be read aloud. Tables stay: poems are often taken for one.
const NOT_TEXT = /image|photo|chart|diagram|caption|advert|formula|page-number|folio|header|footer|footnote/;
const LONGEST_LESSON = 30;
const QUESTIONS_AT_ONCE = 40;
const EXERCISE = 0.65;

interface Part {
  text: string;
  title: boolean;
}

/** Turns a photo of a printed page into short reading pages. No pages means it could not be read. */
export const POST = guarded(10, async (request) => {
  const form = await request.formData();
  const chosen = needLanguage(form.get("lang"));
  const blocks = await readPhoto(needImage(form.get("photo")), chosen);
  const parts: Part[] = blocks
    .filter((b) => !NOT_TEXT.test(b.tag))
    .flatMap((b) => (b.tag === "table" ? tableLines(b.text) : [b.text]).map((text) => ({ text, title: b.tag.includes("title") })))
    // Now and then the last sentence of a block is returned again as a block of its own.
    .filter(({ text }, i, all) => i === 0 || text.split(/\s+/).length < 3 || !all[i - 1].text.endsWith(text));
  const lang = languageOfText(parts.map((p) => p.text).join(" "), chosen);
  if (!lang) return Response.json({ lang: chosen.code, pages: [] });
  return Response.json({ lang: lang.code, pages: splitPrinted(await dropExercises(parts)).slice(0, LONGEST_LESSON) });
});

/** Prism only decides which parts to leave out. No model writes any of the text the child reads. */
async function dropExercises(parts: Part[]): Promise<string[]> {
  try {
    const groups = Array.from({ length: Math.ceil(parts.length / QUESTIONS_AT_ONCE) }, (_, i) => parts.slice(i * QUESTIONS_AT_ONCE, (i + 1) * QUESTIONS_AT_ONCE));
    const scores = await Promise.all(
      groups.map((group) =>
        rate(
          group.map((p) => p.text),
          (part) =>
            `Is "${part}" an exercise, a question put to the pupil, an instruction to pupils or teachers, a word meaning, or a section heading such as "Exercises", and not part of the story, poem or lesson passage?`,
        ),
      ),
    );
    const wanted = scores.flat().map((score) => score < EXERCISE);
    // A title belongs with what follows it: "The Red Kite" stays with its story, "New Words" goes with its list.
    for (let i = parts.length - 2; i >= 0; i--) if (parts[i].title) wanted[i] = wanted[i + 1];
    const kept = parts.filter((_, i) => wanted[i]);
    if (kept.length) return kept.map((p) => p.text);
  } catch (error) {
    console.warn("Could not find the exercises, using the whole page:", describe(error));
  }
  return parts.map((p) => p.text);
}
