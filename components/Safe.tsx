"use client";

import { useEffect, useRef, useState } from "react";
import { makeBackup, restoreBackup } from "@/lib/backup";
import { askToInstall, installWay } from "@/lib/install";
import type { LangCode } from "@/lib/languages";
import { phrase, phraseAudio, type PhraseId } from "@/lib/phrases";
import { play, stop } from "@/lib/player";
import { today } from "@/lib/visit";
import { Bhulakkad, RoundButton, Screen } from "./ui";

/** Keeps a family's books safe without an account: a file they send to themselves, and a place on the home screen. */
export function Safe({ lang, hasBooks, onHome, onSaved, onRestored }: { lang: LangCode; hasBooks: boolean; onHome: () => void; onSaved: () => void; onRestored: () => void }) {
  const [says, setSays] = useState<PhraseId>("safeIntro");
  const [install, setInstall] = useState(installWay);
  const [busy, setBusy] = useState(false);
  // Made ahead, because phones only open the share sheet right after a tap.
  const file = useRef<Promise<File> | undefined>(undefined);
  const input = useRef<HTMLInputElement>(null);

  function say(id: PhraseId) {
    setSays(id);
    return play(phraseAudio(lang, id));
  }

  useEffect(() => {
    if (hasBooks) {
      file.current = makeBackup(today());
      file.current.catch(() => {}); // Reported when they press save.
    }
    let current = true;
    say("safeIntro").then((heard) => heard && current && installWay() !== "no" && say("installOffer"));
    return () => {
      current = false;
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function save() {
    stop();
    setBusy(true);
    try {
      const backup = await (file.current ??= makeBackup(today()));
      if (!(await share(backup))) return;
      onSaved();
      say("safeSaved");
    } catch {
      file.current = undefined;
      say("error");
    } finally {
      setBusy(false);
    }
  }

  async function restore(chosen: File | undefined) {
    if (!chosen) return;
    setBusy(true);
    try {
      await restoreBackup(chosen);
      onRestored();
      say("safeRestored");
    } catch {
      say("safeBad");
    } finally {
      setBusy(false);
    }
  }

  async function putOnPhone() {
    stop();
    if (install === "explain") return void say("installIphone");
    await askToInstall();
    setInstall(installWay());
  }

  return (
    <Screen
      top={
        <>
          <RoundButton icon="home" size="small" hideLabel label={phrase(lang, "labelHome")} onClick={onHome} />
          <RoundButton icon="speaker" size="small" hideLabel label={phrase(lang, "labelHear")} onClick={() => say(says)} />
        </>
      }
      foot={
        <>
          <RoundButton icon="open" tone="blue" label={phrase(lang, "labelRestore")} disabled={busy} onClick={() => { stop(); input.current?.click(); }} />
          {install !== "no" && <RoundButton icon="phone" tone="yellow" label={phrase(lang, "labelInstall")} disabled={busy} onClick={putOnPhone} />}
          <RoundButton icon="shield" tone="green" size="big" label={phrase(lang, "labelSave")} disabled={busy || !hasBooks} onClick={save} />
          <input
            ref={input}
            type="file"
            accept=".txt,text/plain"
            hidden
            onChange={(e) => {
              restore(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </>
      }
    >
      <Bhulakkad mood={says === "safeSaved" || says === "safeRestored" ? "happy" : "awake"} size={150} />
      <p className="question" role="status">{phrase(lang, says)}</p>
    </Screen>
  );
}

/** Opens the phone's share sheet, or downloads the file where there is none. False if they changed their mind. */
async function share(file: File): Promise<boolean> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if ((error as Error).name === "AbortError") return false;
    }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  return true;
}
