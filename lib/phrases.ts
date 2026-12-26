import type { LangCode } from "./languages";
import type { Mood } from "./sarvam";
import data from "./phrases.json";

export type PhraseId = keyof (typeof data)["hi"];

const all = data as Partial<Record<LangCode, Partial<Record<PhraseId, string>>>>;

/** Everything the app says that is not part of a story. Hindi fills any gap. */
export function phrase(lang: LangCode, id: PhraseId): string {
  return all[lang]?.[id] ?? data.hi[id];
}

/** Saved audio for a phrase, so the app's own voice never waits for the network. */
export function phraseAudio(lang: LangCode, id: PhraseId): string {
  return `/audio/${all[lang]?.[id] ? lang : "hi"}/${id}.mp3`;
}

export const SPOKEN = (Object.keys(data.hi) as PhraseId[]).filter((id) => !id.startsWith("label"));

/** Phrases Bhulakkad says. */
export const isBhulakkads = (id: PhraseId) => /^b[A-Z]/.test(id);

/** How a phrase should sound. Instructions stay neutral, so they are clear. */
export const DELIVERY: Partial<Record<PhraseId, { mood: Mood; laugh?: boolean }>> = {
  making: { mood: "happy" },
  finished: { mood: "happy" },
  dailyDone: { mood: "happy" },
  checkAllGood: { mood: "happy" },
  checkSome: { mood: "happy" },
  safeRestored: { mood: "happy" },
  bHello: { mood: "happy", laugh: true },
  bForgot: { mood: "confused" },
  bWrong: { mood: "confused" },
  bReadToMe: { mood: "happy" },
  bThanks: { mood: "happy", laugh: true },
  bBye: { mood: "happy" },
};
