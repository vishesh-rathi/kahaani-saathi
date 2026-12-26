"use client";

import { useEffect, useRef, useState } from "react";
import { newId, readPhoto } from "@/lib/client";
import type { LangCode } from "@/lib/languages";
import { phrase, phraseAudio, type PhraseId } from "@/lib/phrases";
import { play, stop } from "@/lib/player";
import { shrink } from "@/lib/photo";
import { saveAudio } from "@/lib/store";
import type { Book } from "@/lib/types";
import { Bhulakkad, RoundButton, Screen } from "./ui";

/** Turns a photo of a schoolbook page into a book the child can practise. */
export function Photo({ lang, onHome, onBook }: { lang: LangCode; onHome: () => void; onBook: (b: Book) => void }) {
  const [says, setSays] = useState<PhraseId>("photoHow");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<File>();
  const input = useRef<HTMLInputElement>(null);
  const alive = useRef(true);

  function say(id: PhraseId) {
    setSays(id);
    return play(phraseAudio(lang, id));
  }

  useEffect(() => {
    alive.current = true;
    say("photoHow");
    return () => {
      alive.current = false;
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function read(file: File) {
    setFailed(undefined);
    setBusy(true);
    say("photoReading");
    // Reading takes about ten seconds; a silent screen would look broken.
    const reassure = setTimeout(() => say("wait"), 9000);
    try {
      const photo = await shrink(file, 2000).catch(() => null);
      const found = photo && (await readPhoto(photo, lang));
      if (!alive.current) return;
      if (!found || found.pages.length === 0) return void say("photoUnclear");
      const book: Book = {
        id: newId(),
        lang: found.lang,
        createdAt: Date.now(),
        pages: found.pages.map((text, i) => ({ id: `p${i}`, text, answer: -1 })),
        newLines: [],
        recordings: 0,
        approved: true,
        photo: true,
        lastForgotten: [],
      };
      // The cover is how someone who cannot read finds this page again.
      await shrink(photo, 400).then((cover) => saveAudio(`${book.id}/cover`, cover)).catch(() => {});
      if (alive.current) onBook(book);
    } catch {
      if (!alive.current) return;
      setFailed(file);
      say("error");
    } finally {
      clearTimeout(reassure);
      if (alive.current) setBusy(false);
    }
  }

  return (
    <Screen
      top={
        <>
          <RoundButton icon="home" size="small" hideLabel label={phrase(lang, "labelHome")} onClick={onHome} />
          {!busy && <RoundButton icon="speaker" size="small" hideLabel label={phrase(lang, "labelHear")} onClick={() => say(says)} />}
        </>
      }
      foot={
        busy ? (
          <div className="working"><i /><i /><i /></div>
        ) : (
          <>
            {failed && <RoundButton icon="again" tone="yellow" label={phrase(lang, "labelTryAgain")} onClick={() => read(failed)} />}
            <RoundButton icon="camera" tone="blue" size="big" label={phrase(lang, "labelPhoto")} onClick={() => { stop(); input.current?.click(); }} />
          </>
        )
      }
    >
      <Bhulakkad mood={says === "photoUnclear" ? "confused" : "awake"} />
      <p className="question" role="status">{phrase(lang, says)}</p>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // So the same photo can be chosen again.
          if (file) read(file);
        }}
      />
    </Screen>
  );
}
