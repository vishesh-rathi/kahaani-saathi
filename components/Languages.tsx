"use client";

import { useEffect, useRef, useState } from "react";
import { hearLanguage } from "@/lib/client";
import { findLanguage, LANGUAGES, type LangCode } from "@/lib/languages";
import { appName } from "@/lib/name";
import { phrase, phraseAudio } from "@/lib/phrases";
import { play, stop, unlock } from "@/lib/player";
import { record, type Recording } from "@/lib/recorder";
import { Bhulakkad, Icon, RoundButton, Screen } from "./ui";

type Step =
  | { at: "idle" | "asking" | "listening" | "thinking" }
  | { at: "listing"; lit?: LangCode }
  | { at: "confirm"; lang: LangCode };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Chooses the language without any reading. One tap, then the person says its
 * name, and the app asks them to confirm in that language. If it cannot tell, it
 * reads the names out and they press the green button when they hear theirs.
 */
export function Languages({ onPick }: { onPick: (lang: LangCode) => void }) {
  const [step, setStep] = useState<Step>({ at: "idle" });
  const mic = useRef<Recording | undefined>(undefined);
  // Every new action takes the next turn, which ends whatever was still running.
  const turn = useRef(0);

  function begin(): () => boolean {
    const mine = ++turn.current;
    mic.current?.cancel();
    mic.current = undefined;
    stop();
    return () => turn.current === mine;
  }
  useEffect(
    () => () => {
      begin();
    },
    [],
  );

  async function ask() {
    unlock();
    const current = begin();
    setStep({ at: "asking" });
    await play(phraseAudio("hi", "sayLanguage"));
    if (current()) listen();
  }

  async function listen() {
    const current = begin();
    try {
      const session = await record({ seconds: 7, untilQuiet: true });
      if (!current()) return session.cancel();
      mic.current = session;
      setStep({ at: "listening" });
      const clip = await session.result;
      if (!current() || !clip) return;
      mic.current = undefined;
      setStep({ at: "thinking" });
      const lang = await hearLanguage(clip);
      if (!current()) return;
      if (lang) return confirm(lang);
    } catch {
      if (!current()) return;
    }
    list();
  }

  async function confirm(lang: LangCode) {
    unlock();
    begin();
    setStep({ at: "confirm", lang });
    play(phraseAudio(lang, "confirmLanguage"));
  }

  async function list() {
    const current = begin();
    setStep({ at: "listing" });
    await play(phraseAudio("hi", "listLanguages"));
    for (let round = 0; round < 2; round++) {
      for (const { code } of LANGUAGES) {
        if (!current()) return;
        setStep({ at: "listing", lit: code });
        await play(phraseAudio(code, "name"));
        await wait(1300); // Time to reach the button.
      }
    }
    if (current()) setStep({ at: "idle" });
  }

  if (step.at === "confirm") {
    const { lang } = step;
    return (
      <Screen
        top={
          <>
            <span className="gap" />
            <RoundButton icon="speaker" size="small" hideLabel label={phrase(lang, "labelHear")} onClick={() => play(phraseAudio(lang, "confirmLanguage"))} />
          </>
        }
        foot={
          <>
            <RoundButton icon="mic" tone="red" label={phrase(lang, "labelChange")} onClick={ask} />
            <RoundButton icon="yes" tone="green" size="big" label={phrase(lang, "labelYes")} onClick={() => onPick(lang)} />
          </>
        }
      >
        <Bhulakkad mood="happy" size={170} />
        <p className="page" lang={lang}>{findLanguage(lang)?.name}</p>
        <p className="prompt" lang={lang}>{phrase(lang, "confirmLanguage")}</p>
      </Screen>
    );
  }

  const lit = step.at === "listing" ? step.lit : undefined;
  return (
    <Screen
      top={
        <>
          <span className="gap" />
          <h1>{appName()}</h1>
          <RoundButton icon="speaker" size="small" hideLabel label="सब भाषाएँ सुनिए / Hear all languages" onClick={() => { unlock(); list(); }} />
        </>
      }
      foot={
        step.at === "listing" ? (
          <>
            <RoundButton icon="mic" tone="red" label="बोलिए" onClick={ask} />
            <RoundButton icon="yes" tone="green" size="big" label={lit ? findLanguage(lit)!.name : "यही है"} disabled={!lit} onClick={() => lit && confirm(lit)} />
          </>
        ) : step.at === "thinking" ? (
          <div className="working" role="status" aria-label="Listening to your answer"><i /><i /><i /></div>
        ) : (
          <button
            className={step.at === "listening" ? "mic on" : step.at === "asking" ? "mic" : "mic inviting"}
            aria-label="अपनी भाषा का नाम बोलिए / Say the name of your language"
            onClick={() => (step.at === "listening" ? mic.current?.stop() : step.at === "asking" ? listen() : ask())}
          >
            <Icon name={step.at === "listening" ? "ear" : "mic"} />
          </button>
        )
      }
    >
      <p className="question" role="status">
        {step.at === "listing" ? "अपनी भाषा सुनते ही हरा बटन दबाइए" : "अपनी भाषा का नाम बोलिए"}
        <small lang="en">{step.at === "listing" ? "Press green when you hear your language" : "Say the name of your language"}</small>
      </p>
      <div className="languages">
        {LANGUAGES.map((l) => (
          <button key={l.code} lang={l.code} className={lit === l.code ? "card lit" : "card"} onClick={() => confirm(l.code)}>
            {l.name}
            {l.beta && <small>beta</small>}
          </button>
        ))}
      </div>
    </Screen>
  );
}
