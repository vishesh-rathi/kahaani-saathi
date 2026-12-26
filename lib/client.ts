import { findLanguage, type LangCode } from "./languages";
import { loadAudio, saveAudio } from "./store";
import type { Book } from "./types";
import { bookWords, type PageDraft } from "./words";

async function post(path: string, body: BodyInit, seconds: number, json = true): Promise<Response> {
  const response = await fetch(path, {
    method: "POST",
    body,
    headers: json ? { "Content-Type": "application/json" } : undefined,
    signal: AbortSignal.timeout(seconds * 1000),
  });
  if (!response.ok) throw new Error(`${path} ${response.status}`);
  return response;
}

export async function transcribe(audio: Blob, lang: LangCode): Promise<string> {
  const form = new FormData();
  form.set("audio", audio, "answer");
  form.set("lang", lang);
  return (await (await post("/api/transcribe", form, 45, false)).json()).transcript;
}

/** Which language someone named, or null if that was unclear or is not one we have. */
export async function hearLanguage(audio: Blob): Promise<LangCode | null> {
  const form = new FormData();
  form.set("audio", audio, "answer");
  const { lang } = await (await post("/api/language", form, 25, false)).json();
  return findLanguage(lang)?.code ?? null;
}

export async function readPhoto(photo: Blob, lang: LangCode): Promise<{ lang: LangCode; pages: string[] }> {
  const form = new FormData();
  form.set("photo", photo, "page.jpg");
  form.set("lang", lang);
  return (await post("/api/photo", form, 60, false)).json();
}

export async function followUp(lang: LangCode, job: string, answers: string[]): Promise<string | null> {
  try {
    return (await (await post("/api/follow-up", JSON.stringify({ lang, job, answers }), 9)).json()).question;
  } catch {
    return null; // The app plays its saved question instead.
  }
}

export async function makePages(lang: LangCode, answers: string[], single = false): Promise<PageDraft[]> {
  return (await (await post("/api/pages", JSON.stringify({ lang, answers, single }), 58)).json()).pages;
}

export async function makeNewLines(lang: LangCode, pages: string[]): Promise<string[]> {
  return (await (await post("/api/new-lines", JSON.stringify({ lang, pages }), 58)).json()).lines;
}

export async function speech(lang: LangCode, text: string, who: "narrator" | "bhulakkad" = "narrator"): Promise<Blob> {
  return (await post("/api/speak", JSON.stringify({ lang, text, who }), 58)).blob();
}

const loading = new Map<string, Promise<string | Blob>>();

/** Audio for a page or new line. It is made once, then kept with the book. */
export function bookAudio(book: Book, id: string, text: string, who: "narrator" | "bhulakkad" = "narrator") {
  const name = who === "bhulakkad" ? `b-${id}` : id;
  if (book.sample) return Promise.resolve(`/audio/${book.id}/${name}.mp3`);
  // Changing this number has every book spoken again, after a change of voice.
  const key = `${book.id}/v2-${name}`;
  const cacheKey = `${key}|${text}`;
  let audio = loading.get(cacheKey);
  if (!audio) {
    audio = (async () => {
      const saved = await loadAudio(key);
      if (saved) return saved;
      const made = await speech(book.lang, text, who);
      await saveAudio(key, made);
      return made;
    })();
    loading.set(cacheKey, audio);
    audio.finally(() => loading.delete(cacheKey)).catch(() => {});
  }
  return audio;
}

/** Audio for one word. Made only when someone asks for it. */
export function wordAudio(book: Book, word: string) {
  // The sample's word clips are numbered, to keep Hindi out of file names.
  return bookAudio(book, book.sample ? `w${bookWords(book).indexOf(word)}` : `w-${word}`, word);
}

/** Fetches a book's audio ahead of time, a few clips at once. Failures are retried when the clip is needed. */
export async function prepare(book: Book, items: { id: string; text: string }[], who: "narrator" | "bhulakkad" = "narrator") {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let item = queue.shift(); item; item = queue.shift()) await bookAudio(book, item.id, item.text, who).catch(() => {});
    }),
  );
}

export const newId = () => crypto.randomUUID().slice(0, 8);
