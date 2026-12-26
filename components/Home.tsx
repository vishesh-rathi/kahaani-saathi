"use client";

import { useEffect, useState } from "react";
import { loadAudio } from "@/lib/store";
import type { LangCode } from "@/lib/languages";
import { appName } from "@/lib/name";
import { phrase, phraseAudio } from "@/lib/phrases";
import { play, stop, unlock } from "@/lib/player";
import type { Book } from "@/lib/types";
import { isAwake } from "@/lib/visit";
import { Bhulakkad, Icon, RoundButton, Screen } from "./ui";

export function Home(props: {
  lang: LangCode;
  books: Book[];
  sample: Book;
  /** Missing until enough has been read. */
  onCheck?: () => void;
  onSafe: () => void;
  /** Some books are not in a backup yet. */
  unsaved: boolean;
  /** Whether there is reading to do today. */
  daily: "none" | "due" | "done";
  onDaily: () => void;
  onNew: () => void;
  onPhoto: () => void;
  onOpen: (b: Book) => void;
  onVisit: (b: Book) => void;
  onDelete: (b: Book) => void;
  onLanguage: () => void;
}) {
  const { lang, books, sample, daily, onDaily, onNew, onPhoto, onOpen, onVisit, onDelete, onLanguage, onCheck, onSafe, unsaved } = props;
  const finished = [...books, sample].filter((b) => b.finishedOn);
  // Today's reading ends with Bhulakkad, so he only calls out once it is done.
  const awake = daily === "due" ? undefined : finished.find(isAwake);
  const welcome = daily === "due" ? "dailyHome" : "home";
  const sleeping = [...finished].sort((a, b) => (b.lastVisitOn ?? b.finishedOn!).localeCompare(a.lastVisitOn ?? a.finishedOn!))[0];

  useEffect(() => {
    play(awake ? phraseAudio(lang, "bForgot") : phraseAudio(lang, welcome));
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
          <h1>{appName(lang)}</h1>
          <RoundButton icon="speaker" size="small" hideLabel label={phrase(lang, "labelHear")} onClick={() => { unlock(); play(phraseAudio(lang, welcome)); }} />
        </>
      }
      foot={
        <>
          <RoundButton icon="mic" tone="red" label={phrase(lang, "labelNew")} onClick={tap(onNew)} />
          <RoundButton icon="camera" tone="blue" size={daily === "due" ? undefined : "big"} label={phrase(lang, "labelPhoto")} onClick={tap(onPhoto)} />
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
          <span className="question">{phrase(lang, "bForgot")}</span>
        </button>
      ) : sleeping ? (
        <button className="wake" onClick={tap(() => onVisit(sleeping))}>
          <Bhulakkad mood="asleep" size={140} />
          <span className={daily === "due" ? "pill quiet" : "pill"}>{phrase(lang, "labelWake")}</span>
        </button>
      ) : (
        <Bhulakkad mood="awake" size={170} />
      )}
      <div className="extras">
        {onCheck && <button className="pill quiet" onClick={tap(onCheck)}><Icon name="star" />{phrase(lang, "labelCheck")}</button>}
        <button className={unsaved ? "pill quiet unsaved" : "pill quiet"} onClick={tap(onSafe)}><Icon name="shield" />{phrase(lang, "labelSafe")}</button>
      </div>
      <div className="shelf">
        {[...books].sort((a, b) => b.createdAt - a.createdAt).map((b, i) => (
          <div key={b.id} className="spine">
            <button className={`book c${i % 4}`} lang={b.lang} onClick={tap(() => onOpen(b))}>
              {b.photo && <Cover id={b.id} />}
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
        <button className="book sample" lang={sample.lang} onClick={tap(() => onOpen(sample))}>
          <small>{phrase(lang, "labelSample")}</small>
          <span>{sample.pages[0].text}</span>
        </button>
      </div>
    </Screen>
  );
}

/** The photo a book was made from, so it can be found without reading. */
function Cover({ id }: { id: string }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let made: string | undefined;
    let current = true;
    loadAudio(`${id}/cover`)
      .then((photo) => {
        if (photo && current) setUrl((made = URL.createObjectURL(photo)));
      })
      .catch(() => {});
    return () => {
      current = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [id]);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img className="cover" src={url} alt="" /> : null;
}
