"use client";

import { useEffect, useRef, useState } from "react";
import { bookAudio, prepare } from "@/lib/client";
import type { LangCode } from "@/lib/languages";
import { phrase, phraseAudio, type PhraseId } from "@/lib/phrases";
import { play, stop } from "@/lib/player";
import type { ReadingItem } from "@/lib/practice";
import { Dots, Icon, RoundButton, Screen } from "./ui";

/**
 * A two-minute check the adult can run any time. The child reads without help,
 * the adult hears the page and says how it went. There are no marks: what was
 * hard simply comes back tomorrow.
 */
export function Check({ lang, items, onHome, onAnswer }: { lang: LangCode; items: ReadingItem[]; onHome: () => void; onAnswer: (item: ReadingItem, well: boolean) => void }) {
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [heard, setHeard] = useState(false);
  const [notice, setNotice] = useState<PhraseId | undefined>("checkIntro");
  const explained = useRef(false);
  const alive = useRef(true);
  const item = items[answers.length];

  function say(id: PhraseId) {
    setNotice(id);
    return play(phraseAudio(lang, id));
  }

  useEffect(() => {
    alive.current = true;
    say("checkIntro");
    for (const book of new Set(items.map((i) => i.book))) prepare(book, items.filter((i) => i.book === book));
    return () => {
      alive.current = false;
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Plays a page. Resolves to true if it was heard to the end. */
  async function hear(which: ReadingItem) {
    setNotice(undefined);
    try {
      const audio = await bookAudio(which.book, which.id, which.text);
      return alive.current && (await play(audio));
    } catch {
      if (alive.current) say("error");
      return false;
    }
  }

  async function reveal() {
    const finished = await hear(item);
    if (!alive.current) return;
    setHeard(true);
    if (finished && !explained.current) {
      explained.current = true;
      say("checkJudge");
    }
  }

  function answer(well: boolean) {
    stop();
    onAnswer(item, well);
    const all = [...answers, well];
    setAnswers(all);
    setHeard(false);
    setNotice(undefined);
    if (all.length === items.length) say(all.every(Boolean) ? "checkAllGood" : "checkSome");
  }

  if (!item)
    return (
      <Screen foot={<RoundButton icon="home" size="big" label={phrase(lang, "labelHome")} onClick={onHome} />}>
        <p className="question" role="status">{phrase(lang, answers.every(Boolean) ? "checkAllGood" : "checkSome")}</p>
        <div className="choices">
          {items.map((i, n) => (
            <button key={i.key} className={answers[n] ? "card result well" : "card result"} lang={i.book.lang} onClick={() => hear(i)}>
              <span className="mark"><Icon name={answers[n] ? "yes" : "again"} /></span>
              {i.text}
            </button>
          ))}
        </div>
      </Screen>
    );

  return (
    <Screen
      top={
        <>
          <RoundButton icon="home" size="small" hideLabel label={phrase(lang, "labelHome")} onClick={onHome} />
          <Dots count={items.length} at={answers.length} />
          <RoundButton icon="speaker" size="small" hideLabel label={phrase(lang, "labelAgain")} onClick={() => say(heard ? "checkJudge" : "checkIntro")} />
        </>
      }
      foot={
        heard ? (
          <>
            <RoundButton icon="ear" tone="blue" label={phrase(lang, "labelHear")} onClick={() => hear(item)} />
            <RoundButton icon="again" tone="yellow" size="big" label={phrase(lang, "labelTomorrow")} onClick={() => answer(false)} />
            <RoundButton icon="yes" tone="green" size="big" label={phrase(lang, "labelWell")} onClick={() => answer(true)} />
          </>
        ) : (
          <RoundButton icon="ear" tone="blue" size="big" label={phrase(lang, "labelHear")} onClick={reveal} />
        )
      }
    >
      <p className="page" lang={item.book.lang}>{item.text}</p>
      <p className="prompt" role="status">{notice && phrase(lang, notice)}</p>
    </Screen>
  );
}
