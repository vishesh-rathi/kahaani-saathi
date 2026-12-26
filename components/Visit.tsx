"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { bookAudio, prepare } from "@/lib/client";
import type { LangCode } from "@/lib/languages";
import { phrase, phraseAudio, type PhraseId } from "@/lib/phrases";
import { play, stop } from "@/lib/player";
import type { Book } from "@/lib/types";
import { choicesFor, forVisit, pickForgotten } from "@/lib/visit";
import { Bhulakkad, Dots, RoundButton, Screen, type ElephantMood } from "./ui";

/** Bhulakkad retells the book, and needs help with two pages he has forgotten. */
export function Visit({ lang, book: whole, onHome, onDone }: { lang: LangCode; book: Book; onHome: () => void; onDone: (forgotten: string[]) => void }) {
  const [book] = useState(() => forVisit(whole));
  const [forgotten] = useState(() => pickForgotten(book));
  const [at, setAt] = useState(-1); // -1 is his greeting; past the last page is his goodbye.
  const [phase, setPhase] = useState<"telling" | "choosing" | "reading">("telling");
  const [wrong, setWrong] = useState<string[]>([]);
  const [says, setSays] = useState<PhraseId | undefined>("bHello");
  const alive = useRef(true);
  const page = book.pages[at];
  const choices = useMemo(() => (page ? choicesFor(book, page) : []), [book, page]);

  const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

  /** Speaks a saved line. Waits a moment even without sound, so the text can be seen. */
  async function say(id: PhraseId) {
    setSays(id);
    if (!(await play(phraseAudio(lang, id)))) await pause(1200);
  }

  async function tell() {
    setSays(undefined);
    const audio = await bookAudio(book, page.id, page.text, "bhulakkad").catch(() => null);
    if (!alive.current) return;
    if (!audio || !(await play(audio))) await pause(2500);
  }

  useEffect(() => {
    alive.current = true;
    prepare(book, book.pages, "bhulakkad");
    return () => {
      alive.current = false;
      stop();
    };
  }, [book]);

  useEffect(() => {
    let current = true;
    (async () => {
      if (at === -1) await say("bHello");
      else if (at >= book.pages.length) {
        await say("bBye");
        if (current) onDone(forgotten);
        return;
      } else if (forgotten.includes(page.id)) {
        setWrong([]);
        setPhase("choosing");
        return void say("bForgot");
      } else await tell();
      if (current) setAt(at + 1);
    })();
    return () => {
      current = false;
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);

  function choose(id: string, text: string) {
    if (text === page.text) {
      setPhase("reading");
      say("bReadToMe");
    } else {
      setWrong([...wrong, id]);
      say("bWrong");
    }
  }

  async function confirmed() {
    setPhase("telling");
    await say("bThanks");
    if (!alive.current) return;
    await tell();
    if (alive.current) setAt(at + 1);
  }

  const mood: ElephantMood = phase === "choosing" ? "confused" : says === "bHello" || says === "bThanks" || phase === "reading" ? "happy" : "awake";

  return (
    <Screen
      top={
        <>
          <RoundButton icon="home" size="small" hideLabel label={phrase(lang, "labelHome")} onClick={onHome} />
          <Dots count={book.pages.length} at={Math.max(0, at)} />
          {phase === "telling" ? (
            <span className="gap" />
          ) : (
            <RoundButton icon="speaker" size="small" hideLabel label={phrase(lang, "labelAgain")} onClick={() => say(phase === "choosing" ? "bForgot" : "bReadToMe")} />
          )}
        </>
      }
      foot={phase === "reading" && <RoundButton icon="yes" tone="green" size="big" label={phrase(lang, "labelYes")} onClick={confirmed} />}
    >
      <Bhulakkad mood={mood} size={phase === "telling" ? 220 : 150} />
      {phase === "telling" ? (
        <p className={says ? "question" : "page"} lang={says ? lang : book.lang} aria-live="polite">{says ? phrase(lang, says) : page?.text}</p>
      ) : (
        <p className="prompt" role="status">{says && phrase(lang, says)}</p>
      )}
      {phase === "choosing" && (
        <div className="choices">
          {choices.map((c) => (
            <button key={c.id} className="card" lang={book.lang} disabled={wrong.includes(c.id)} onClick={() => choose(c.id, c.text)}>
              {c.text}
            </button>
          ))}
        </div>
      )}
      {phase === "reading" && <p className="page" lang={book.lang}>{page.text}</p>}
    </Screen>
  );
}
