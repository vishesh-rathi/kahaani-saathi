"use client";

import { useEffect, useRef, useState } from "react";
import { bookAudio, prepare } from "@/lib/client";
import { phrase, phraseAudio, type PhraseId } from "@/lib/phrases";
import { play, stop } from "@/lib/player";
import { loadAudio } from "@/lib/store";
import type { Book } from "@/lib/types";
import { Dots, RoundButton, Screen } from "./ui";

/**
 * The Reader reads a page aloud, then hears it. The Storyteller compares the two
 * by ear. The microphone is never used here.
 */
export function Read({ book, onHome, onFinished }: { book: Book; onHome: () => void; onFinished: () => void }) {
  const lang = book.lang;
  const [at, setAt] = useState(0);
  const [heard, setHeard] = useState(false);
  const [notice, setNotice] = useState<PhraseId | undefined>("readIntro");
  const [original, setOriginal] = useState<Blob>();
  const judgeExplained = useRef(false);
  const alive = useRef(true);

  // New lines are made in the background and join the end when they are ready.
  const items = [
    ...book.pages,
    ...book.newLines.map((text, i) => ({ id: `n${i}`, text, answer: -1 })),
  ];
  const item = items[Math.min(at, items.length - 1)];
  const isNew = at >= book.pages.length;

  useEffect(() => {
    alive.current = true;
    play(phraseAudio(lang, "readIntro"));
    return () => {
      alive.current = false;
      stop();
    };
  }, [lang]);

  useEffect(() => {
    prepare(book, items);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.newLines.length]);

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
    try {
      const audio = await bookAudio(book, item.id, item.text);
      if (!alive.current) return;
      const finished = await play(audio);
      if (!alive.current) return;
      setHeard(true);
      if (finished && !judgeExplained.current) {
        judgeExplained.current = true;
        setNotice("judge");
        play(phraseAudio(lang, "judge"));
      }
    } catch {
      if (!alive.current) return;
      // Reading can go on without the audio.
      setHeard(true);
      setNotice("error");
      play(phraseAudio(lang, "error"));
    }
  }

  function next() {
    stop();
    setNotice(undefined);
    if (at + 1 >= items.length) return onFinished();
    setHeard(false);
    setAt(at + 1);
    if (at + 1 === book.pages.length) {
      setNotice("newIntro");
      play(phraseAudio(lang, "newIntro"));
    }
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
            <RoundButton icon="again" tone="yellow" label={phrase(lang, "labelAgain")} onClick={() => { stop(); setNotice(undefined); setHeard(false); }} />
            <RoundButton icon="next" tone="green" size="big" label={phrase(lang, "labelNext")} onClick={next} />
          </>
        ) : (
          <RoundButton icon="ear" tone="blue" size="big" label={phrase(lang, "labelHear")} onClick={hear} />
        )
      }
    >
      <p className={isNew ? "page new" : "page"} lang={lang}>{item.text}</p>
      <p className="prompt" role="status">{notice && phrase(lang, notice)}</p>
    </Screen>
  );
}
