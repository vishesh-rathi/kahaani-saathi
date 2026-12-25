"use client";

import { useEffect, useState } from "react";
import { LANGUAGES, type LangCode } from "@/lib/languages";
import { phrase, phraseAudio } from "@/lib/phrases";
import { play, stop, unlock } from "@/lib/player";
import type { Book } from "@/lib/types";
import { isAwake } from "@/lib/visit";
import { Bhulakkad, Icon, RoundButton, Screen } from "./ui";

export function Languages({ onPick }: { onPick: (lang: LangCode) => void }) {
  const [lit, setLit] = useState<LangCode>();

  async function readAll() {
    unlock();
    for (const { code } of LANGUAGES) {
      setLit(code);
      if (!(await play(phraseAudio(code, "name")))) break;
    }
    setLit(undefined);
  }
  useEffect(() => stop, []);

  return (
    <Screen>
      <h1>कहानी साथी</h1>
      <RoundButton icon="speaker" tone="red" size="big" hideLabel label="अपनी भाषा सुनकर चुनिए / Hear the languages" onClick={readAll} />
      <div className="languages">
        {LANGUAGES.map((l) => (
          <button
            key={l.code}
            lang={l.code}
            className={lit === l.code ? "card lit" : "card"}
            onClick={() => {
              unlock();
              onPick(l.code);
            }}
          >
            {l.name}
            {l.beta && <small>beta</small>}
          </button>
        ))}
      </div>
    </Screen>
  );
}

export function Home(props: {
  lang: LangCode;
  books: Book[];
  sample: Book;
  onNew: () => void;
  onOpen: (b: Book) => void;
  onVisit: (b: Book) => void;
  onDelete: (b: Book) => void;
  onLanguage: () => void;
}) {
  const { lang, books, sample, onNew, onOpen, onVisit, onDelete, onLanguage } = props;
  const finished = [...books, sample].filter((b) => b.finishedOn);
  const awake = finished.find(isAwake);
  const sleeping = [...finished].sort((a, b) => (b.lastVisitOn ?? b.finishedOn!).localeCompare(a.lastVisitOn ?? a.finishedOn!))[0];

  useEffect(() => {
    play(awake ? phraseAudio(awake.lang, "bForgot") : phraseAudio(lang, "home"));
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
          <RoundButton icon="speaker" size="small" hideLabel label={phrase(lang, "labelHear")} onClick={() => { unlock(); play(phraseAudio(lang, "home")); }} />
        </>
      }
      foot={<RoundButton icon="mic" tone="red" size="big" label={phrase(lang, "labelNew")} onClick={tap(onNew)} />}
    >
      {awake ? (
        <button className="wake calling" onClick={tap(() => onVisit(awake))}>
          <Bhulakkad mood="confused" />
          <span className="question">{phrase(awake.lang, "bForgot")}</span>
        </button>
      ) : sleeping ? (
        <button className="wake" onClick={tap(() => onVisit(sleeping))}>
          <Bhulakkad mood="asleep" size={170} />
          <span className="pill">{phrase(lang, "labelWake")}</span>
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
