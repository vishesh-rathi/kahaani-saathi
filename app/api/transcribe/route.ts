import { guarded, needAudio, needLanguage } from "@/lib/guard";
import { transcribe } from "@/lib/sarvam";

export const maxDuration = 60;

export const POST = guarded(2, async (request) => {
  const form = await request.formData();
  const lang = needLanguage(form.get("lang"));
  return Response.json({ transcript: await transcribe(needAudio(form.get("audio")), lang) });
});
