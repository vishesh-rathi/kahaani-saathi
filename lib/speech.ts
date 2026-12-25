import "server-only";
import { SarvamAIClient } from "sarvamai";

/** Speaks Hindi text with Bulbul and returns MP3 audio. */
export async function speak(text: string): Promise<Buffer> {
  const apiSubscriptionKey = process.env.SARVAM_API_KEY;
  if (!apiSubscriptionKey) throw new Error("SARVAM_API_KEY is not set");

  const client = new SarvamAIClient({ apiSubscriptionKey });
  const response = await client.textToSpeech.convert({
    text,
    model: "bulbul:v4-flash",
    language_code: "hi-IN",
    speaker: "roopa_hi_narration",
    output_audio_codec: "mp3",
  });
  return Buffer.from(response.audios[0], "base64");
}
