"use client";

import { useEffect, useRef, useState } from "react";
import { bookAudio, makePages, newId, prepare, transcribe } from "@/lib/client";
import { phrase, phraseAudio, type PhraseId } from "@/lib/phrases";
import { play, stop } from "@/lib/player";
import { saveAudio, saveBook } from "@/lib/store";
import type { Book } from "@/lib/types";
import { MicButton, useMic } from "./Tell";
import { Dots, RoundButton, Screen } from "./ui";

/** The Storyteller hears every page, and keeps, repeats or changes it. */
export function Approve({ book: first, onHome, onApproved }: { book: Book; onHome: () => void; onApproved: (b: Book) => void }) {
  const [book, setBook] = useState(first);
  const [at, setAt] = useState(0);
  const [mode, setMode] = useState<"listen" | "record" | "working" | "write">("listen");
  const [notice, setNotice] = useState<PhraseId>();
  const [draft, setDraft] = useState("");
  const introduced = useRef(false);
  const alive = useRef(true);
  const lang = book.lang;
  const page = book.pages[at];

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      stop();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    prepare(book, book.pages);
    (async () => {
      if (!introduced.current) {
        const heard = await play(phraseAudio(lang, "approveIntro"));
        if (cancelled || !heard) return;
        introduced.current = true;
      }
      if (!cancelled) speakPage();
    })();
    return () => {
      cancelled = true;
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page.id]);

  function tellProblem(id: PhraseId) {
    setNotice(id);
    play(phraseAudio(lang, id));
  }

  async function speakPage() {
    setNotice(undefined);
    introduced.current = true;
    const wanted = page.id;
    try {
      const audio = await bookAudio(book, page.id, page.text);
      if (alive.current && wanted === page.id) await play(audio);
    } catch {
      if (alive.current) tellProblem("error");
    }
  }

  async function update(next: Book) {
    setBook(next);
    await saveBook(next);
  }

  async function accept() {
    stop();
    if (at + 1 < book.pages.length) return setAt(at + 1);
    const done = { ...book, approved: true };
    await update(done);
    onApproved(done);
  }

  /** Swaps this page for new ones, or drops it when there are none. */
  async function replace(texts: string[], answer: number, recordings = book.recordings) {
    const fresh = texts.map((text) => ({ id: newId(), text, answer }));
    const pages = book.pages.flatMap((p) => (p.id === page.id ? fresh : [p]));
    if (pages.length === 0) return setMode("listen");
    await update({ ...book, pages, recordings });
    setAt(Math.min(at, pages.length - 1));
    setMode("listen");
  }

  async function heard(clip: Blob) {
    setNotice(undefined);
    setMode("working");
    play(phraseAudio(lang, "wait"));
    try {
      const text = await transcribe(clip, lang);
      if (!alive.current) return;
      if (!text) {
        setMode("record");
        return tellProblem("notHeard");
      }
      const drafts = await makePages(lang, [text], true);
      if (!alive.current) return;
      await saveAudio(`${book.id}/a${book.recordings}`, clip);
      await replace(drafts.map((d) => d.text), book.recordings, book.recordings + 1);
    } catch {
      if (!alive.current) return;
      setMode("record");
      tellProblem("error");
    }
  }

  const mic = useMic(heard, () => tellProblem("micBlocked"));

  return (
    <Screen
      top={
        <>
          <RoundButton icon="home" size="small" hideLabel label={phrase(lang, "labelHome")} onClick={onHome} />
          <Dots count={book.pages.length} at={at} />
          <RoundButton
            icon="pencil"
            size="small"
            hideLabel
            label={phrase(lang, "labelEdit")}
            disabled={mode !== "listen"}
            onClick={() => {
              stop();
              setDraft(page.text);
              setMode("write");
            }}
          />
        </>
      }
      foot={
        mode === "listen" ? (
          <>
            <RoundButton icon="mic" tone="red" label={phrase(lang, "labelChange")} onClick={() => { setMode("record"); play(phraseAudio(lang, "changeHow")); }} />
            <RoundButton icon="again" tone="yellow" label={phrase(lang, "labelAgain")} onClick={speakPage} />
            <RoundButton icon="yes" tone="green" size="big" label={phrase(lang, "labelYes")} onClick={accept} />
          </>
        ) : mode === "record" ? (
          <>
            <MicButton recording={mic.recording} label={phrase(lang, "howToRecord")} onClick={mic.toggle} />
            {!mic.recording && <RoundButton icon="next" className="flip" label={phrase(lang, "labelAgain")} hideLabel onClick={() => { stop(); setNotice(undefined); setMode("listen"); }} />}
          </>
        ) : mode === "write" ? (
          <RoundButton icon="yes" tone="green" size="big" label={phrase(lang, "labelYes")} onClick={() => { const text = draft.trim(); if (text === page.text) setMode("listen"); else replace(text ? [text] : [], page.answer); }} />
        ) : (
          <div className="working" role="status" aria-label={phrase(lang, "wait")}><i /><i /><i /></div>
        )
      }
    >
      {mode === "write" ? (
        <textarea className="page" value={draft} maxLength={200} autoFocus aria-label={phrase(lang, "labelEdit")} onChange={(e) => setDraft(e.target.value)} />
      ) : (
        <p className={mode === "listen" ? "page" : "page faded"} lang={lang}>{page.text}</p>
      )}
      {(notice || mode === "record") && <p className="prompt" role="status">{phrase(lang, notice ?? "changeHow")}</p>}
    </Screen>
  );
}
