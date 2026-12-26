import { guarded, needLanguage, needTexts, readJson } from "@/lib/guard";
import { phrase } from "@/lib/phrases";
import { ask } from "@/lib/sarvam";
import { words } from "@/lib/words";

export const maxDuration = 30;

const JOBS = {
  who: "ask who was with them; if they already said, ask what one of those people did",
  next: "ask what happened next, without suggesting an answer",
  end: "ask how it all ended",
};

export const POST = guarded(1, async (request) => {
  const body = await readJson(request);
  const lang = needLanguage(body.lang);
  const answers = needTexts(body.answers, 6, 2000);
  const job = JOBS[body.job as keyof typeof JOBS] ?? JOBS.next;

  const question = await ask(
    `An elderly person is telling a true childhood memory aloud, in ${lang.english}. You are a warm, curious listener.
Reply in simple spoken ${lang.english}, in its own script, as ONE natural sentence or two: a brief delighted echo of one thing they just said, then one short question.
The pattern, shown in English: "Oh, the mango tree! Who climbed it with you?" or "The gardener saw you! What did he do then?"
The question must ${job}. Do not ask about anything they already told you. Never guess or add facts, and never name anything they did not mention.
${body.job === "end" ? `The question must be exactly: ${phrase(lang.code, "savedEnd")}\n` : ""}Speak to them directly and respectfully as "you". At most 16 words in total. Output only the words to be spoken: no quotes, no labels, no emoji.`,
    answers.map((a, i) => `Answer ${i + 1}: ${a}`).join("\n"),
  );

  // A null question tells the app to play its saved one instead.
  const usable = question.length <= 200 && words(question).length <= 26 && /[?？؟]\s*$/.test(question) && !question.includes("\n");
  return Response.json({ question: usable ? question : null });
});
