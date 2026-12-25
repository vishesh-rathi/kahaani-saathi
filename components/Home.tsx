"use client";

import { useEffect } from "react";
import type { LangCode } from "@/lib/languages";
import { phrase, phraseAudio } from "@/lib/phrases";
import { play, stop, unlock } from "@/lib/player";
import type { Book } from "@/lib/types";
import { isAwake } from "@/lib/visit";
import { Bhulakkad, Icon, RoundButton, Screen } from "./ui";

export function Home(props: {
  lang: LangCode;
  books: Book[];
  sample: Book;
  /** Whether there is reading to do today. */
  daily: "none" | "due" | "done";
  onDaily: () => void;
  onNew: () => void;
  onOpen: (b: Book) => void;
  onVisit: (b: Book) => void;
  onDelete: (b: Book) => void;
  onLanguage: () => void;
}) {
  const { lang, books, sample, daily, onDaily, onNew, onOpen, onVisit, onDelete, onLanguage } = props;
  const finished = [...books, sample].filter((b) => b.finishedOn);
  // Today's reading ends with Bhulakkad, so he only calls out once it is done.
  const awake = daily === "due" ? undefined : finished.find(isAwake);
  const welcome = daily === "due" ? "dailyHome" : "home";
  const sleeping = [...finished].sort((a, b) => (b.lastVisitOn ?? b.finishedOn!).localeCompare(a.lastVisitOn ?? a.finishedOn!))[0];

  useEffect(() => {
    play(awake ? phraseAudio(awake.lang, "bForgot") : phraseAudio(lang, welcome));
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
          <h1>कहानी साथी</h1>
          <RoundButton icon="speaker" size="small" hideLabel label={phrase(lang, "labelHear")} onClick={() => { unlock(); play(phraseAudio(lang, welcome)); }} />
        </>
      }
      foot={
        <>
          <RoundButton icon="mic" tone="red" size={daily === "due" ? undefined : "big"} label={phrase(lang, "labelNew")} onClick={tap(onNew)} />
          {daily !== "none" && (
            <RoundButton
              icon={daily === "due" ? "book" : "yes"}
              // The voice says "the yellow button", so nothing else here may be yellow.
              tone={daily === "due" ? "yellow" : "plain"}
              size={daily === "due" ? "big" : undefined}
              className={daily === "due" ? "calling" : ""}
              label={phrase(lang, "labelToday")}
              onClick={tap(onDaily)}
            />
          )}
        </>
      }
    >
      {awake ? (
        <button className="wake calling" onClick={tap(() => onVisit(awake))}>
          <Bhulakkad mood="confused" />
          <span className="question">{phrase(awake.lang, "bForgot")}</span>
        </button>
      ) : sleeping ? (
        <button className="wake" onClick={tap(() => onVisit(sleeping))}>
          <Bhulakkad mood="asleep" size={170} />
          <span className={daily === "due" ? "pill quiet" : "pill"}>{phrase(lang, "labelWake")}</span>
        </button>
      ) : (
        <Bhulakkad mood="awake" size={170} />
      )}
      <div className="shelf">
        {[...books].sort((a, b) => b.createdAt - a.createdAt).map((b, i) => (
          <div key={b.id} className="spine">
            <button className={`book c${i % 4}`} lang={b.lang} onClick={tap(() => onOpen(b))}>
              <span>{b.pages[0].text}</span>
            </button>
            <button
              className="bin"
              aria-label={phrase(lang, "labelDelete")}
              onClick={() => window.confirm(`${phrase(lang, "labelDelete")}?\n\n${b.pages[0].text}`) && onDelete(b)}
            >
              <Icon name="bin" />
            </button>
          </div>
        ))}
        <button className="book sample" lang="hi" onClick={tap(() => onOpen(sample))}>
          <small>{phrase(lang, "labelSample")}</small>
          <span>{sample.pages[0].text}</span>
        </button>
      </div>
    </Screen>
  );
}
