import { guarded, needLanguage, needText, readJson } from "@/lib/guard";
import { speak } from "@/lib/sarvam";

export const maxDuration = 60;

export const POST = guarded(1, async (request) => {
  const body = await readJson(request);
  const { audio } = await speak(
    needText(body.text, 300),
    needLanguage(body.lang),
    body.who === "bhulakkad" ? "bhulakkad" : "narrator",
    { mood: body.who === "bhulakkad" ? "happy" : undefined },
  );
  return new Response(new Uint8Array(audio), { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
});
