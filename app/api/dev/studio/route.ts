import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { findLanguage } from "@/lib/languages";
import { DELIVERY, isBhulakkads, SPOKEN } from "@/lib/phrases";
import { sampleFor } from "@/lib/sample";
import { bookWords } from "@/lib/words";
import { askJson, describe, speak, type Mood, type Speaker } from "@/lib/sarvam";

// Makes the saved phrases and audio in this repo. It only runs under `npm run dev`.
export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development") return new Response(null, { status: 404 });
  const { task, lang: code, only } = (await request.json()) as { task: string; lang: string; only?: string[] };
  const lang = findLanguage(code);
  if (!lang) return Response.json({ error: "bad_language" }, { status: 400 });

  const phrasesFile = path.join(process.cwd(), "lib/phrases.json");
  const phrases = JSON.parse(await readFile(phrasesFile, "utf8")) as Record<string, Record<string, string>>;

  if (task === "translate") {
    const source = phrases.hi;
    const ids = Object.keys(source).filter((id) => id !== "name" && (!only || only.includes(id)));
    const translated = await askJson<Record<string, string>>(
      `Translate the spoken lines of a children's reading app from Hindi to ${lang.english}, in its own script.
Use warm, everyday spoken ${lang.english} that a grandparent who never went to school understands. Address the grandparent respectfully.
Keys starting with "b" are spoken by a playful, forgetful little male elephant to a child: informal and childlike. "भुलक्कड़ हाथी" means "forgetful elephant": translate it naturally.
Keys starting with "label" are button labels: one to three words. Keep colours, meaning and "..." pauses. Do not add anything.`,
      JSON.stringify(Object.fromEntries(ids.map((id) => [id, source[id]]))),
      { type: "object", additionalProperties: false, required: ids, properties: Object.fromEntries(ids.map((id) => [id, { type: "string" }])) },
      { seconds: 110, maxTokens: 12000 },
    );
    return Response.json(only ? translated : { name: lang.name, ...translated });
  }

  const sample = sampleFor(lang.code);
  const jobs: { file: string; text: string; who: Speaker; mood?: Mood; laugh?: boolean }[] =
    task === "sample"
      ? [
          ...sample.pages.map((p) => ({ file: `${sample.id}/${p.id}.mp3`, text: p.text, who: "narrator" as const })),
          ...sample.newLines.map((text, i) => ({ file: `${sample.id}/n${i}.mp3`, text, who: "narrator" as const })),
          ...bookWords(sample).map((text, i) => ({ file: `${sample.id}/w${i}.mp3`, text, who: "narrator" as const })),
          ...sample.pages.map((p) => ({ file: `${sample.id}/b-${p.id}.mp3`, text: p.text, who: "bhulakkad" as const, mood: "happy" as const })),
        ]
      : SPOKEN.filter((id) => phrases[code]?.[id]).map((id) => ({
          file: `${code}/${id}.mp3`,
          text: phrases[code][id],
          who: isBhulakkads(id) ? ("bhulakkad" as const) : ("narrator" as const),
          ...DELIVERY[id],
        }));

  const result = { made: 0, skipped: 0, standardVoice: [] as string[], failed: [] as string[] };
  const queue = jobs.filter((j) => !only || only.some((o) => j.file.endsWith(`/${o}.mp3`)));
  await Promise.all(
    // Few at once: Sarvam allows 150 clips a minute.
    Array.from({ length: 2 }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        const file = path.join(process.cwd(), "public/audio", job.file);
        if (!only && (await access(file).then(() => true, () => false))) {
          result.skipped++;
          continue;
        }
        try {
          const { audio, expressive } = await speak(job.text, lang, job.who, job);
          await mkdir(path.dirname(file), { recursive: true });
          await writeFile(file, audio);
          result.made++;
          if (!expressive) result.standardVoice.push(job.file);
        } catch (error) {
          result.failed.push(`${job.file}: ${describe(error)}`);
        }
      }
    }),
  );
  return Response.json(result);
}
