"use client";

import { useEffect, useRef, useState } from "react";
import { bookAudio, prepare, wordAudio } from "@/lib/client";
import type { LangCode } from "@/lib/languages";
import { phrase, phraseAudio, type PhraseId } from "@/lib/phrases";
import { play, stop } from "@/lib/player";
import type { Attempt, ReadingItem } from "@/lib/practice";
import { loadAudio } from "@/lib/store";
import { words } from "@/lib/words";
import { Dots, RoundButton, Screen } from "./ui";

/**
 * The Reader reads a page aloud, then hears it. The Storyteller compares the two
 * by ear. The microphone is never used here: what was hard is learned only from
 * the buttons they press.
 */
export function Read(props: {
  /** What the app speaks to the adult. The page may be in another language. */
  lang: LangCode;
  items: ReadingItem[];
  intro: PhraseId;
  /** Where to begin, for a book left halfway. */
  start?: number;
  onHome: () => void;
  onAttempt: (item: ReadingItem, attempt: Attempt) => void;
  onFinished: () => void;
}) {
  const { lang, items, intro, start = 0, onHome, onAttempt, onFinished } = props;
  const [at, setAt] = useState(start);
  const [heard, setHeard] = useState(false);
  const [notice, setNotice] = useState<PhraseId | undefined>(intro);
  const [original, setOriginal] = useState<Blob>();
  const [lit, setLit] = useState<number>();
  const attempt = useRef<Attempt>({ stumbled: false, words: [] });
  const explained = useRef(new Set<PhraseId>());
  const alive = useRef(true);

  // New lines are made in the background and join the end when they are ready.
  const item = items[Math.min(at, items.length - 1)];
  const { book } = item;

  /** Shows and speaks a saved line. Resolves to false if something interrupted it. */
  function say(id: PhraseId) {
    explained.current.add(id);
    setNotice(id);
    return play(phraseAudio(lang, id));
  }

  /** Explains the kind of item now on screen, the first time it appears. */
  async function explain(next: ReadingItem) {
    if (next.kind === "word") return explained.current.has("wordIntro") || say("wordIntro");
    if (next.kind === "new" && intro === "readIntro" && !explained.current.has("newIntro")) return say("newIntro");
    if (!explained.current.has("tapWord")) return say("tapWord");
  }

  useEffect(() => {
    alive.current = true;
    say(intro).then((finished) => finished && alive.current && explain(item));
    return () => {
      alive.current = false;
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Only the next few, so a long page does not ask for everything at once.
    const soon = items.slice(at, at + 4).filter((i) => i.kind !== "word");
    for (const b of new Set(soon.map((i) => i.book))) prepare(b, soon.filter((i) => i.book === b));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, items.length]);

  useEffect(() => {
    let current = true;
    setOriginal(undefined);
    if (!book.sample && item.answer >= 0)
      loadAudio(`${book.id}/a${item.answer}`).then((clip) => current && setOriginal(clip)).catch(() => {});
    return () => {
      current = false;
    };
  }, [book.id, book.sample, item.answer]);

  async function hear() {
    setNotice(undefined);
    setLit(undefined);
    try {
      const audio = await (item.kind === "word" ? wordAudio(book, item.text) : bookAudio(book, item.id, item.text));
      if (!alive.current) return;
      const finished = await play(audio);
      if (!alive.current) return;
      setHeard(true);
      if (finished && !explained.current.has("judge")) say("judge");
    } catch {
      if (!alive.current) return;
      // Reading can go on without the audio.
      setHeard(true);
      say("error");
    }
  }

  async function hearWord(index: number, word: string) {
    attempt.current.stumbled = true;
    if (!attempt.current.words.includes(word)) attempt.current.words.push(word);
    stop();
    setNotice(undefined);
    setLit(index);
    try {
      const audio = await wordAudio(book, word);
      if (alive.current) await play(audio);
    } catch {
      if (alive.current) say("error");
    }
    if (alive.current) setLit((now) => (now === index ? undefined : now));
  }

  function again() {
    attempt.current.stumbled = true;
    stop();
    setNotice(undefined);
    setHeard(false);
  }

  function next() {
    stop();
    onAttempt(item, attempt.current);
    attempt.current = { stumbled: false, words: [] };
    setNotice(undefined);
    setLit(undefined);
    if (at + 1 >= items.length) return onFinished();
    setHeard(false);
    setAt(at + 1);
    explain(items[at + 1]);
  }

  return (
    <Screen
      top={
        <>
          <RoundButton icon="home" size="small" hideLabel label={phrase(lang, "labelHome")} onClick={onHome} />
          <Dots count={items.length} at={at} />
          {original ? (
            <RoundButton icon="speaker" size="small" hideLabel label={phrase(lang, "labelOriginal")} onClick={() => play(original)} />
          ) : (
            <span className="gap" />
          )}
        </>
      }
      foot={
        heard ? (
          <>
            <RoundButton icon="ear" tone="blue" label={phrase(lang, "labelHear")} onClick={hear} />
            <RoundButton icon="again" tone="yellow" label={phrase(lang, "labelAgain")} onClick={again} />
            <RoundButton icon="next" tone="green" size="big" label={phrase(lang, "labelNext")} onClick={next} />
          </>
        ) : (
          <RoundButton icon="ear" tone="blue" size="big" label={phrase(lang, "labelHear")} onClick={hear} />
        )
      }
    >
      <p className={`page ${item.kind}`} lang={book.lang}>
        {item.kind === "word"
          ? item.text
          : item.text.split(/\s+/).map((shown, i) => {
              const word = words(shown).join(" ");
              return (
                <span key={`${item.key}-${i}`}>
                  {i > 0 && " "}
                  {word ? (
                    <button className={lit === i ? "word lit" : "word"} onClick={() => hearWord(i, word)}>{shown}</button>
                  ) : (
                    shown
                  )}
                </span>
              );
            })}
      </p>
      <p className="prompt" role="status">{notice && phrase(lang, notice)}</p>
    </Screen>
  );
}
