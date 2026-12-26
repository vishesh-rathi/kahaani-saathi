"use client";

import { useEffect, useState } from "react";
import { makeNewLines, prepare } from "@/lib/client";
import { findLanguage, type LangCode } from "@/lib/languages";
import { protectBooks, watchForInstall } from "@/lib/install";
import { phrase, phraseAudio } from "@/lib/phrases";
import { play, stop } from "@/lib/player";
import { FEWEST_TO_CHECK, firstUnread, pickCheck, pickDaily, readingItems, reschedule, type Attempt, type ReadingItem } from "@/lib/practice";
import { SAMPLES, sampleFor } from "@/lib/sample";
import { deleteBook, listBooks, saveBook } from "@/lib/store";
import type { Book } from "@/lib/types";
import { isAwake, today } from "@/lib/visit";
import { Approve } from "./Approve";
import { Books } from "./Books";
import { Check } from "./Check";
import { Home } from "./Home";
import { Languages } from "./Languages";
import { Photo } from "./Photo";
import { Read } from "./Read";
import { Safe } from "./Safe";
import { Starters, Tell } from "./Tell";
import { Jumbo, RoundButton, Screen, type StarterName } from "./ui";
import { Visit } from "./Visit";

type View =
  | { at: "loading" | "languages" | "home" | "starters" | "photo" | "books" | "safe" }
  | { at: "tell"; starter: StarterName }
  | { at: "daily" | "check"; items: ReadingItem[] }
  | { at: "dailyDone" }
  | { at: "approve" | "read" | "finished" | "visit"; id: string };

export default function App() {
  const [view, setView] = useState<View>({ at: "loading" });
  const [lang, setLang] = useState<LangCode>("hi");
  const [books, setBooks] = useState<Book[]>([]);

  useEffect(() => {
    (async () => {
      setBooks(await listBooks().catch(() => []));
      const saved = findLanguage(localStorage.getItem("lang"));
      if (saved) setLang(saved.code);
      setView({ at: saved ? "home" : "languages" });
    })();
  }, []);

  useEffect(watchForInstall, []);

  // Asked only once there is something to protect.
  const hasBooks = books.length > 0;
  useEffect(() => {
    if (hasBooks) protectBooks();
  }, [hasBooks]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const home = () => setView({ at: "home" });
  // The sample's text comes from the code; only its progress is stored.
  const example = sampleFor(lang);
  const stored = books.find((b) => b.id === example.id);
  const sample: Book = {
    ...example,
    finishedOn: stored?.finishedOn,
    lastVisitOn: stored?.lastVisitOn,
    lastForgotten: stored?.lastForgotten ?? [],
    practice: stored?.practice,
  };
  const own = books.filter((b) => !b.sample);
  const find = (id: string) => (id === example.id ? sample : own.find((b) => b.id === id));

  function keep(book: Book) {
    setBooks((all) => [...all.filter((b) => b.id !== book.id), book]);
    saveBook(book).catch(() => {});
  }

  function change(id: string, update: (book: Book) => Partial<Book>) {
    setBooks((all) => {
      const book = all.find((b) => b.id === id) ?? SAMPLES.find((s) => s.id === id);
      if (!book) return all; // It was deleted in the meantime.
      const next = { ...book, ...update(book) };
      saveBook(next).catch(() => {});
      return [...all.filter((b) => b.id !== id), next];
    });
  }

  /** Plans when a page comes back. A word shown on its own is part of its page. */
  function record(item: ReadingItem, attempt: Attempt) {
    if (item.kind === "word") return;
    change(item.book.id, (b) => ({
      practice: { ...b.practice, [item.id]: reschedule(b.practice?.[item.id], attempt, today()) },
    }));
  }

  async function addNewLines(book: Book) {
    const newLines = await makeNewLines(book.lang, book.pages.map((p) => p.text)).catch(() => []);
    if (newLines.length) change(book.id, () => ({ newLines }));
  }

  if (view.at === "loading") return <Screen><Jumbo mood="awake" /></Screen>;
  if (view.at === "languages")
    return (
      <Languages
        onPick={(code) => {
          localStorage.setItem("lang", code);
          setLang(code);
          home();
        }}
      />
    );
  if (view.at === "starters") return <Starters lang={lang} onHome={home} onPick={(starter) => setView({ at: "tell", starter })} />;
  if (view.at === "photo")
    return (
      <Photo
        lang={lang}
        onHome={home}
        onBook={(book) => {
          keep(book);
          setView({ at: "read", id: book.id });
        }}
      />
    );
  if (view.at === "tell")
    return (
      <Tell
        lang={lang}
        starter={view.starter}
        onHome={home}
        onBook={(book) => {
          keep(book);
          setView({ at: "approve", id: book.id });
        }}
      />
    );

  const book = "id" in view ? find(view.id) : undefined;
  if (book && view.at === "approve")
    return (
      <Approve
        key={book.id}
        book={book}
        onHome={async () => {
          setBooks(await listBooks());
          home();
        }}
        onApproved={(done) => {
          keep(done);
          addNewLines(done);
          setView({ at: "read", id: done.id });
        }}
      />
    );
  if (book && view.at === "read")
    return (
      <Read
        key={book.id}
        lang={lang}
        items={readingItems(book)}
        start={firstUnread(book)}
        intro="readIntro"
        onHome={home}
        onAttempt={record}
        onFinished={() => {
          change(book.id, (b) => ({ finishedOn: b.finishedOn ?? today() }));
          prepare(book, book.pages.slice(0, 10), "jumbo");
          setView({ at: "finished", id: book.id });
        }}
      />
    );
  if (book && view.at === "finished") return <Finished lang={lang} onHome={home} onWake={() => setView({ at: "visit", id: book.id })} />;
  if (book && view.at === "visit")
    return (
      <Visit
        key={book.id}
        lang={lang}
        book={book}
        onHome={home}
        onDone={(forgotten) => {
          change(book.id, () => ({ lastVisitOn: today(), lastForgotten: forgotten }));
          home();
        }}
      />
    );

  // Families may read schoolbooks in more than one language; the sample joins in only in its own language.
  const speakable = lang === sample.lang ? [...own, sample] : own;
  if (view.at === "daily")
    return (
      <Read
        lang={lang}
        items={view.items}
        intro="dailyIntro"
        onHome={home}
        onAttempt={record}
        onFinished={() => {
          localStorage.setItem("practisedOn", today());
          // Jumbo is the reward, on the days he is awake.
          const awake = speakable.find(isAwake);
          setView(awake ? { at: "visit", id: awake.id } : { at: "dailyDone" });
        }}
      />
    );
  const check = pickCheck(speakable, today());
  const onCheck = check.length >= FEWEST_TO_CHECK ? () => setView({ at: "check", items: check }) : undefined;
  if (view.at === "check")
    return <Check lang={lang} items={view.items} onHome={home} onAnswer={(item, well) => record(item, { stumbled: !well, words: [] })} />;
  if (view.at === "safe")
    return (
      <Safe
        lang={lang}
        hasBooks={hasBooks}
        onHome={home}
        onSaved={() => localStorage.setItem("savedAt", String(Date.now()))}
        onRestored={async () => setBooks(await listBooks())}
      />
    );
  if (view.at === "dailyDone") return <DailyDone lang={lang} onHome={home} onCheck={onCheck} />;

  const open = (b: Book) => {
    if (b.approved && !b.sample && !b.photo && b.newLines.length === 0) addNewLines(b);
    setView({ at: b.approved ? "read" : "approve", id: b.id });
  };
  const unsaved = own.some((b) => b.createdAt > Number(localStorage.getItem("savedAt") ?? 0));
  if (view.at === "books")
    return (
      <Books
        lang={lang}
        books={own}
        sample={sample}
        onCheck={onCheck}
        onSafe={() => setView({ at: "safe" })}
        unsaved={unsaved}
        onOpen={open}
        onDelete={(b) => {
          setBooks((all) => all.filter((x) => x.id !== b.id));
          deleteBook(b.id).catch(() => {});
        }}
        onHome={home}
      />
    );

  const daily = pickDaily(speakable, today());
  return (
    <Home
      daily={daily.length === 0 ? "none" : localStorage.getItem("practisedOn") === today() ? "done" : "due"}
      onDaily={() => setView({ at: "daily", items: daily })}
      lang={lang}
      books={own}
      sample={sample}
      onNew={() => setView({ at: "starters" })}
      onPhoto={() => setView({ at: "photo" })}
      onBooks={() => setView({ at: "books" })}
      onOpen={open}
      onVisit={(b) => setView({ at: "visit", id: b.id })}
      onLanguage={() => setView({ at: "languages" })}
      unsaved={unsaved}
    />
  );
}

function DailyDone({ lang, onHome, onCheck }: { lang: LangCode; onHome: () => void; onCheck?: () => void }) {
  useEffect(() => {
    play(phraseAudio(lang, "dailyDone"));
    return stop;
  }, [lang]);
  return (
    <Screen
      foot={
        <>
          {onCheck && <RoundButton icon="star" label={phrase(lang, "labelCheck")} onClick={onCheck} />}
          <RoundButton icon="home" size="big" label={phrase(lang, "labelHome")} onClick={onHome} />
        </>
      }
    >
      <Jumbo mood="happy" />
      <p className="question">{phrase(lang, "dailyDone")}</p>
    </Screen>
  );
}

function Finished({ lang, onHome, onWake }: { lang: LangCode; onHome: () => void; onWake: () => void }) {
  useEffect(() => {
    play(phraseAudio(lang, "finished"));
    return stop;
  }, [lang]);
  return (
    <Screen
      foot={
        <>
          <RoundButton icon="home" label={phrase(lang, "labelHome")} onClick={onHome} />
          <RoundButton icon="play" tone="yellow" size="big" label={phrase(lang, "labelWake")} onClick={onWake} />
        </>
      }
    >
      <Jumbo mood="asleep" />
      <p className="question">{phrase(lang, "finished")}</p>
    </Screen>
  );
}
