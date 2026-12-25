"use client";

import { useEffect, useRef, useState } from "react";
import { followUp, makePages, newId, speech, transcribe } from "@/lib/client";
import type { LangCode } from "@/lib/languages";
import { phrase, phraseAudio, type PhraseId } from "@/lib/phrases";
import { play, stop } from "@/lib/player";
import { MAX_SECONDS, record, type Recording } from "@/lib/recorder";
import { saveAudio, saveBook } from "@/lib/store";
import type { Book } from "@/lib/types";
import { Bhulakkad, Dots, Icon, Picture, RoundButton, Screen, type StarterName } from "./ui";

const STARTERS: StarterName[] = ["Trouble", "Friend", "Journey", "Festival"];

/** Each follow-up has a job, so the story always gets a middle and an end. */
const FOLLOW_UPS: { job: string; saved: PhraseId }[] = [
  { job: "who", saved: "savedWho" },
  { job: "next", saved: "savedNext" },
  { job: "next", saved: "savedNext" },
  { job: "end", saved: "savedEnd" },
];

export function Starters({ lang, onPick, onHome }: { lang: LangCode; onPick: (s: StarterName) => void; onHome: () => void }) {
  const [lit, setLit] = useState<StarterName>();

  async function readAll() {
    if (!(await play(phraseAudio(lang, "pickStarter")))) return;
    for (const name of STARTERS) {
      setLit(name);
      if (!(await play(phraseAudio(lang, `starter${name}`)))) break;
    }
    setLit(undefined);
  }
  useEffect(() => {
    readAll();
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Screen
      top={
        <>
          <RoundButton icon="home" size="small" hideLabel label={phrase(lang, "labelHome")} onClick={onHome} />
          <RoundButton icon="speaker" size="small" hideLabel label={phrase(lang, "labelHear")} onClick={readAll} />
        </>
      }
    >
      <p className="prompt">{phrase(lang, "pickStarter")}</p>
      <div className="starters">
        {STARTERS.map((name) => (
          <button key={name} className={lit === name ? "card lit" : "card"} onClick={() => onPick(name)}>
            <Picture name={name} />
            <span>{phrase(lang, `starter${name}`)}</span>
          </button>
        ))}
      </div>
    </Screen>
  );
}

/** The red microphone button, with a ring that empties as the time runs out. */
export function MicButton({ recording, disabled, label, onClick }: { recording: boolean; disabled?: boolean; label: string; onClick: () => void }) {
  return (
    <button className={recording ? "mic on" : "mic"} disabled={disabled} onClick={onClick} aria-label={label} aria-pressed={recording}>
      <svg className="ring" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="46" pathLength="100" style={{ animationDuration: `${MAX_SECONDS}s` }} />
      </svg>
      <Icon name={recording ? "stop" : "mic"} />
    </button>
  );
}

/** Records one clip. `onClip` gets the audio when the person stops or the time runs out. */
export function useMic(onClip: (clip: Blob) => void, onBlocked: () => void) {
  const [recording, setRecording] = useState(false);
  const current = useRef<Recording | undefined>(undefined);
  const starting = useRef(false);
  const gone = useRef(false);

  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      current.current?.cancel();
    };
  }, []);

  async function toggle() {
    if (current.current) return current.current.stop();
    if (starting.current) return;
    starting.current = true;
    stop();
    try {
      const session = await record();
      if (gone.current) return session.cancel();
      current.current = session;
      setRecording(true);
      const clip = await session.result;
      current.current = undefined;
      if (gone.current) return;
      setRecording(false);
      if (clip) onClip(clip);
    } catch {
      onBlocked();
    } finally {
      starting.current = false;
    }
  }
  return { recording, toggle };
}

type Question = { text: string; audio: string | Blob };

export function Tell({ lang, starter, onHome, onBook }: { lang: LangCode; starter: StarterName; onHome: () => void; onBook: (b: Book) => void }) {
  const saved = (id: PhraseId): Question => ({ text: phrase(lang, id), audio: phraseAudio(lang, id) });
  const [question, setQuestion] = useState<Question>(() => saved(`ask${starter}`));
  const [phase, setPhase] = useState<"asking" | "thinking" | "making" | "failed">("asking");
  const [notice, setNotice] = useState<PhraseId>();
  const [answers, setAnswers] = useState<{ text: string; clip: Blob }[]>([]);
  const retry = useRef<() => void>(() => {});
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    play(question.audio).then((heard) => heard && play(phraseAudio(lang, "howToRecord")));
    return () => {
      alive.current = false;
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function tellProblem(id: PhraseId) {
    setNotice(id);
    play(phraseAudio(lang, id));
  }

  async function heard(clip: Blob) {
    setNotice(undefined);
    setPhase("thinking");
    const ack = play(phraseAudio(lang, "wait"));
    try {
      const text = await transcribe(clip, lang);
      if (!alive.current) return;
      if (!text) {
        setPhase("asking");
        return tellProblem("notHeard");
      }
      const all = [...answers, { text, clip }];
      setAnswers(all);
      const step = FOLLOW_UPS[all.length - 1];
      if (!step) return make(all);

      const next = saved(step.saved);
      const asked = await followUp(lang, step.job, all.map((a) => a.text));
      if (asked) {
        const audio = await speech(lang, asked).catch(() => null);
        if (audio) Object.assign(next, { text: asked, audio });
      }
      await ack;
      if (!alive.current) return;
      setQuestion(next);
      setPhase("asking");
      play(next.audio);
    } catch {
      if (!alive.current) return;
      retry.current = () => heard(clip);
      setPhase("failed");
      tellProblem("error");
    }
  }

  async function make(all: { text: string; clip: Blob }[]) {
    setNotice(undefined);
    setPhase("making");
    const spoken = play(phraseAudio(lang, "making"));
    try {
      const pages = await makePages(lang, all.map((a) => a.text));
      const book: Book = {
        id: newId(),
        lang,
        createdAt: Date.now(),
        pages: pages.map((p) => ({ id: newId(), ...p })),
        newLines: [],
        recordings: all.length,
        lastForgotten: [],
      };
      await Promise.all(all.map((a, i) => saveAudio(`${book.id}/a${i}`, a.clip)));
      await saveBook(book);
      await spoken;
      if (alive.current) onBook(book);
    } catch {
      if (!alive.current) return;
      retry.current = () => make(all);
      setPhase("failed");
      tellProblem("error");
    }
  }

  const mic = useMic(heard, () => tellProblem("micBlocked"));
  const busy = phase === "thinking" || phase === "making";
  const line = notice ? phrase(lang, notice) : phase === "making" ? phrase(lang, "making") : phase === "thinking" ? phrase(lang, "wait") : question.text;

  return (
    <Screen
      top={
        <>
          <RoundButton icon="home" size="small" hideLabel label={phrase(lang, "labelHome")} onClick={onHome} />
          <Dots count={FOLLOW_UPS.length + 1} at={answers.length} />
          <RoundButton icon="speaker" size="small" hideLabel label={phrase(lang, "labelHear")} disabled={busy || mic.recording} onClick={() => play(question.audio)} />
        </>
      }
      foot={
        phase === "failed" ? (
          <RoundButton icon="again" tone="yellow" size="big" label={phrase(lang, "labelTryAgain")} onClick={() => retry.current()} />
        ) : busy ? (
          <div className="working" role="status" aria-label={line}><i /><i /><i /></div>
        ) : (
          <>
            <MicButton recording={mic.recording} label={phrase(lang, "howToRecord")} onClick={mic.toggle} />
            {answers.length >= 2 && !mic.recording && (
              <RoundButton icon="yes" tone="green" label={phrase(lang, "labelDone")} onClick={() => make(answers)} />
            )}
          </>
        )
      }
    >
      {phase === "making" ? <Bhulakkad mood="happy" /> : <div className="picture"><Picture name={starter} /></div>}
      <p className="question" aria-live="polite">{line}</p>
    </Screen>
  );
}
