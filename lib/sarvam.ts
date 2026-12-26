import "server-only";
import { SarvamAIClient, type SarvamAI } from "sarvamai";
import { BHULAKKAD_VOICE, type Language } from "./languages";

let shared: SarvamAIClient | undefined;

function client(): SarvamAIClient {
  const apiSubscriptionKey = process.env.SARVAM_API_KEY;
  if (!apiSubscriptionKey) throw new Error("SARVAM_API_KEY is not set");
  return (shared ??= new SarvamAIClient({ apiSubscriptionKey }));
}

export type Speaker = "narrator" | "bhulakkad";
export type Mood = "happy" | "confused" | "sad";

const FLASH = "bulbul:v4-flash";

async function convert(model: string, text: string, lang: Language, speaker: string, seconds: number) {
  const response = await client().textToSpeech.convert(
    {
      text,
      // The SDK's types lag behind the voices and models the API accepts.
      model: model as SarvamAI.TextToSpeechModel,
      speaker: speaker as SarvamAI.TextToSpeechSpeaker,
      language_code: lang.api as SarvamAI.TextToSpeechLanguage,
      output_audio_codec: "mp3",
      pace: speaker === BHULAKKAD_VOICE ? 1 : 0.85,
    },
    { timeoutInSeconds: seconds, maxRetries: 1 },
  );
  const audio = response.audios?.[0];
  if (!audio) throw new Error("Bulbul returned no audio");
  return Buffer.from(audio, "base64");
}

/** Speaks text as MP3. Bhulakkad uses the expressive model when it is set up and working. */
export async function speak(
  text: string,
  lang: Language,
  who: Speaker,
  { mood, laugh = false }: { mood?: Mood; laugh?: boolean } = {},
): Promise<{ audio: Buffer; expressive: boolean }> {
  // Brackets are how the expressive model marks emotions, so none may come from a story.
  const plain = text.replace(/[<>[\]]/g, " ").trim();
  if (who === "narrator") {
    return { audio: await convert(FLASH, plain, lang, lang.narrator, 20), expressive: false };
  }
  const expressive = process.env.EXPRESSIVE_TTS_MODEL;
  if (expressive) {
    try {
      const script = `${mood ? `<${mood}>` : ""}${plain}${laugh ? " [LAUGH]" : ""}`;
      return { audio: await convert(expressive, script, lang, BHULAKKAD_VOICE, 28), expressive: true };
    } catch (error) {
      console.warn("Expressive voice failed, using Flash:", describe(error));
    }
  }
  return { audio: await convert(FLASH, plain, lang, BHULAKKAD_VOICE, 20), expressive: false };
}

function asFile(recording: Blob): File {
  // Browsers send types such as "audio/webm;codecs=opus"; Sarvam wants the plain type.
  const type = recording.type.split(";")[0] || "audio/webm";
  const extension = type.includes("mp4") ? "m4a" : type.includes("wav") ? "wav" : type.includes("ogg") ? "ogg" : "webm";
  return new File([recording], `answer.${extension}`, { type });
}

export async function transcribe(recording: Blob, lang: Language): Promise<string> {
  const response = await client().speechToText.transcribe(
    // Verbatim keeps numbers as words, which is what a new reader needs.
    { file: asFile(recording), model: "saaras:v4", mode: "verbatim", language_code: lang.api as SarvamAI.SpeechToTextLanguage },
    { timeoutInSeconds: 30, maxRetries: 1 },
  );
  return response.transcript.trim();
}

/** Hears a clip in an unknown language, and writes it in Latin letters. */
export async function hearAnyLanguage(recording: Blob) {
  const response = await client().speechToText.transcribe(
    { file: asFile(recording), model: "saaras:v4", mode: "translit", language_code: "unknown" },
    { timeoutInSeconds: 15, maxRetries: 1 },
  );
  return { latin: response.transcript.trim(), detected: response.language_code };
}

/** Reads a photo of a printed page. Returns its blocks in reading order. */
export async function readPhoto(photo: Blob, lang: Language): Promise<{ text: string; tag: string }[]> {
  const { docAi } = client();
  const file = new File([photo], "page.jpg", { type: "image/jpeg" });
  const quick = { timeoutInSeconds: 10, maxRetries: 1 };
  const { job_id } = await docAi.parse(
    { file: [file], language: lang.api, output_format: "json", content_type: "printed", auto_orient: true },
    { timeoutInSeconds: 15, maxRetries: 0 },
  );
  const giveUp = Date.now() + 35_000;
  for (let status = ""; status !== "completed"; ) {
    if (Date.now() > giveUp) throw new Error("reading the photo took too long");
    await new Promise((r) => setTimeout(r, 1000));
    ({ status } = await docAi.getStatus(job_id, {}, quick));
    if (/failed|rejected|partial/.test(status)) throw new Error(`reading the photo ended as ${status}`);
  }
  const results = (await docAi.getResults(job_id, {}, quick)) as SarvamAI.DocAiParseResults;
  return (results.documents ?? [])
    .flatMap((d) => d.pages ?? [])
    .flatMap((p) => [...(p.blocks ?? [])].sort((a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0)))
    .map((b) => ({ text: b.text ?? "", tag: b.layout_tag ?? "" }))
    .filter((b) => b.text.trim());
}

/** Quick reply for the live conversation. */
export async function ask(
  system: string,
  user: string,
  { seconds = 7, maxTokens = 120, temperature = 0.6 } = {},
): Promise<string> {
  const response = await client().chat.completionsV2(
    {
      model: "sarvam-105b-conversations",
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
      temperature,
      max_tokens: maxTokens,
    },
    { timeoutInSeconds: seconds, maxRetries: 0 },
  );
  return response.choices[0]?.message.content?.trim() ?? "";
}

/** Careful reply that follows a JSON schema. */
export async function askJson<T>(
  system: string,
  user: string,
  schema: Record<string, unknown>,
  { seconds = 40, maxTokens = 4000, temperature = 0.3 } = {},
): Promise<T> {
  const response = await client().chat.completionsV2(
    {
      model: "sarvam-105b",
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
      reasoning_effort: "low",
      temperature,
      max_tokens: maxTokens,
      response_format: { type: "json_schema", json_schema: { name: "reply", strict: true, schema } },
    },
    { timeoutInSeconds: seconds, maxRetries: 0 },
  );
  return JSON.parse(response.choices[0]?.message.content ?? "") as T;
}

/** Asks one yes/no question about each text. Returns the probability of yes, in the same order. */
export async function rate(texts: string[], question: (text: string) => string): Promise<number[]> {
  const response = await client().decisions.create(
    {
      model: "sarvam-prism",
      state: texts.map((text, i) => `${i + 1}. ${text}`).join("\n"),
      questions: Object.fromEntries(texts.map((text, i) => [`q${i}`, { type: "noul" as const, instructions: question(text) }])),
    },
    { timeoutInSeconds: 15, maxRetries: 1 },
  );
  return texts.map((_, i) => (response.answers[`q${i}`] as { noul?: number } | undefined)?.noul ?? 0);
}

/** A short description that is safe to log: no story text and no request headers. */
export function describe(error: unknown): string {
  const status = (error as { statusCode?: number })?.statusCode;
  const message = error instanceof Error ? error.message.split("\n")[0].slice(0, 200) : "unknown error";
  return status ? `${status} ${message}` : message;
}
