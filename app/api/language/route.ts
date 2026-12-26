import { guarded, needAudio } from "@/lib/guard";
import { matchLanguage } from "@/lib/languages";
import { hearAnyLanguage } from "@/lib/sarvam";

export const maxDuration = 40;

export const POST = guarded(1, async (request) => {
  const { latin, detected } = await hearAnyLanguage(needAudio((await request.formData()).get("audio")));
  return Response.json({ lang: matchLanguage(latin, detected)?.code ?? null, heard: latin });
});
