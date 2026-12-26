"use client";

import { useEffect } from "react";
import type { LangCode } from "@/lib/languages";
import { APP_NAME } from "@/lib/name";
import { phrase, phraseAudio } from "@/lib/phrases";
import { play, stop, unlock } from "@/lib/player";
import type { Book } from "@/lib/types";
import { isAwake } from "@/lib/visit";
import { BookCard } from "./Books";
import { Icon, Jumbo, RoundButton, Screen } from "./ui";

/** One thing to do now in the middle, and the ways to add or find a book below it. */
export function Home(props: {
  lang: LangCode;
  books: Book[];
  sample: Book;
  /** Some books are not in a backup yet. */
  unsaved: boolean;
  /** Whether there is reading to do today. */
  daily: "none" | "due" | "done";
  onDaily: () => void;
  onNew: () => void;
  onPhoto: () => void;
  onBooks: () => void;
  onOpen: (b: Book) => void;
  onVisit: (b: Book) => void;
  onLanguage: () => void;
}) {
  const { lang, books, sample, unsaved, daily, onDaily, onNew, onPhoto, onBooks, onOpen, onVisit, onLanguage } = props;
  const due = daily === "due";
  const finished = [...books, sample].filter((b) => b.finishedOn);
  // Today's reading ends with Jumbo, so he only calls out once it is done.
  const awake = due ? undefined : finished.find(isAwake);
  const sleeping = [...finished].sort((a, b) => (b.lastVisitOn ?? b.finishedOn!).localeCompare(a.lastVisitOn ?? a.finishedOn!))[0];
  const newest = [...books].sort((a, b) => b.createdAt - a.createdAt)[0] ?? sample;
  const welcome = due ? "dailyHome" : "home";

  useEffect(() => {
    play(phraseAudio(lang, awake ? "bForgot" : welcome));
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const tap = (action: () => void) => () => {
    unlock();
    stop();
    action();
  };

  return (
    <Screen
      top={
        <>
          <RoundButton icon="globe" size="small" hideLabel label={phrase(lang, "labelLanguage")} onClick={tap(onLanguage)} />
          <h1>{APP_NAME}</h1>
          <RoundButton icon="speaker" size="small" hideLabel label={phrase(lang, "labelHear")} onClick={() => { unlock(); play(phraseAudio(lang, welcome)); }} />
        </>
      }
      // The voice names these buttons by colour, so only today's reading may be yellow.
      foot={
        <>
          <RoundButton icon="mic" tone="red" label={phrase(lang, "labelNew")} onClick={tap(onNew)} />
          <RoundButton icon="camera" tone="blue" size={due ? undefined : "big"} label={phrase(lang, "labelPhoto")} onClick={tap(onPhoto)} />
          <RoundButton icon="books" className={unsaved ? "unsaved" : ""} label={phrase(lang, "labelBooks")} onClick={tap(onBooks)} />
        </>
      }
    >
      {due ? (
        <>
          <Jumbo mood="awake" />
          <button className="today calling" onClick={tap(onDaily)}>
            <Icon name="book" />
            {phrase(lang, "labelToday")}
          </button>
        </>
      ) : awake ? (
        <button className="wake calling" onClick={tap(() => onVisit(awake))}>
          <Jumbo mood="confused" />
          <span className="question">{phrase(lang, "bForgot")}</span>
        </button>
      ) : sleeping ? (
        <button className="wake" onClick={tap(() => onVisit(sleeping))}>
          <Jumbo mood="asleep" />
          <span className="pill quiet">{phrase(lang, "labelWake")}</span>
        </button>
      ) : (
        <Jumbo mood="awake" size={170} />
      )}
      {daily === "done" && !awake && (
        <button className="pill quiet again" onClick={tap(onDaily)}>
          <Icon name="yes" />
          {phrase(lang, "labelToday")}
        </button>
      )}
      {daily === "none" && !finished.length && <BookCard lang={lang} book={newest} onClick={tap(() => onOpen(newest))} />}
    </Screen>
  );
}
