"use client";

import { useEffect, useState } from "react";
import { makeNewLines, prepare } from "@/lib/client";
import { findLanguage, type LangCode } from "@/lib/languages";
import { phrase, phraseAudio } from "@/lib/phrases";
import { play, stop } from "@/lib/player";
import { SAMPLE } from "@/lib/sample";
import { deleteBook, listBooks, saveBook } from "@/lib/store";
import type { Book } from "@/lib/types";
import { today } from "@/lib/visit";
import { Approve } from "./Approve";
import { Home } from "./Home";
import { Languages } from "./Languages";
import { Read } from "./Read";
import { Starters, Tell } from "./Tell";
import { Bhulakkad, RoundButton, Screen, type StarterName } from "./ui";
import { Visit } from "./Visit";

type View =
  | { at: "loading" | "languages" | "home" | "starters" }
  | { at: "tell"; starter: StarterName }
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

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const home = () => setView({ at: "home" });
  // The sample's text comes from the code; only its progress is stored.
  const stored = books.find((b) => b.id === SAMPLE.id);
  const sample: Book = { ...SAMPLE, finishedOn: stored?.finishedOn, lastVisitOn: stored?.lastVisitOn, lastForgotten: stored?.lastForgotten ?? [] };
  const own = books.filter((b) => !b.sample);
  const find = (id: string) => (id === SAMPLE.id ? sample : own.find((b) => b.id === id));

  function keep(book: Book) {
    setBooks((all) => [...all.filter((b) => b.id !== book.id), book]);
    saveBook(book).catch(() => {});
  }

  function change(id: string, update: Partial<Book>) {
    setBooks((all) => {
      const book = all.find((b) => b.id === id);
      if (!book) return all; // It was deleted in the meantime.
      const next = { ...book, ...update };
      saveBook(next).catch(() => {});
      return all.map((b) => (b.id === id ? next : b));
    });
  }

  async function addNewLines(book: Book) {
    const newLines = await makeNewLines(book.lang, book.pages.map((p) => p.text)).catch(() => []);
    if (newLines.length) change(book.id, { newLines });
  }

  if (view.at === "loading") return <Screen><Bhulakkad mood="awake" /></Screen>;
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
        book={book}
        onHome={home}
        onFinished={() => {
          const done = { ...book, finishedOn: book.finishedOn ?? today() };
          keep(done);
          prepare(done, done.pages, "bhulakkad");
          setView({ at: "finished", id: done.id });
        }}
      />
    );
  if (book && view.at === "finished") return <Finished book={book} onHome={home} onWake={() => setView({ at: "visit", id: book.id })} />;
  if (book && view.at === "visit")
    return (
      <Visit
        key={book.id}
        book={book}
        onHome={home}
        onDone={(forgotten) => {
          keep({ ...book, lastVisitOn: today(), lastForgotten: forgotten });
          home();
        }}
      />
    );

  return (
    <Home
      lang={lang}
      books={own}
      sample={sample}
      onNew={() => setView({ at: "starters" })}
      onOpen={(b) => {
        if (b.approved && !b.sample && b.newLines.length === 0) addNewLines(b);
        setView({ at: b.approved ? "read" : "approve", id: b.id });
      }}
      onVisit={(b) => setView({ at: "visit", id: b.id })}
      onDelete={(b) => {
        setBooks((all) => all.filter((x) => x.id !== b.id));
        deleteBook(b.id).catch(() => {});
      }}
      onLanguage={() => setView({ at: "languages" })}
    />
  );
}

function Finished({ book, onHome, onWake }: { book: Book; onHome: () => void; onWake: () => void }) {
  useEffect(() => {
    play(phraseAudio(book.lang, "finished"));
    return stop;
  }, [book.lang]);
  return (
    <Screen
      foot={
        <>
          <RoundButton icon="home" label={phrase(book.lang, "labelHome")} onClick={onHome} />
          <RoundButton icon="play" tone="yellow" size="big" label={phrase(book.lang, "labelWake")} onClick={onWake} />
        </>
      }
    >
      <Bhulakkad mood="asleep" />
      <p className="question">{phrase(book.lang, "finished")}</p>
    </Screen>
  );
}
