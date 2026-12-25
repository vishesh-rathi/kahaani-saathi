import { BadRequest, guarded, needLanguage } from "@/lib/guard";
import { transcribe } from "@/lib/sarvam";

export const maxDuration = 60;

export const POST = guarded(async (request) => {
  const form = await request.formData();
  const lang = needLanguage(form.get("lang"));
  const recording = form.get("audio");
  if (!(recording instanceof Blob) || recording.size === 0 || recording.size > 4_000_000) throw new BadRequest("bad_audio");
  return Response.json({ transcript: await transcribe(recording, lang) });
});
