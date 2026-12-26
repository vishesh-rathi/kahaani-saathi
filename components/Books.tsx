"use client";

import { useEffect, useState } from "react";
import type { LangCode } from "@/lib/languages";
import { phrase, phraseAudio } from "@/lib/phrases";
import { play, stop, unlock } from "@/lib/player";
import { loadAudio } from "@/lib/store";
import type { Book } from "@/lib/types";
import { Icon, RoundButton, Screen } from "./ui";

/** Every book, and what an adult does with them now and then. */
export function Books(props: {
  lang: LangCode;
  books: Book[];
  sample: Book;
  /** Missing until enough has been read. */
  onCheck?: () => void;
  onSafe: () => void;
  /** Some books are not in a backup yet. */
  unsaved: boolean;
  onOpen: (b: Book) => void;
  onDelete: (b: Book) => void;
  onHome: () => void;
}) {
  const { lang, books, sample, onCheck, onSafe, unsaved, onOpen, onDelete, onHome } = props;

  useEffect(() => {
    play(phraseAudio(lang, "booksIntro"));
    return stop;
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
          <RoundButton icon="home" size="small" hideLabel label={phrase(lang, "labelHome")} onClick={onHome} />
          <h1>{phrase(lang, "labelBooks")}</h1>
          <RoundButton icon="speaker" size="small" hideLabel label={phrase(lang, "labelHear")} onClick={() => { unlock(); play(phraseAudio(lang, "booksIntro")); }} />
        </>
      }
      foot={
        <>
          {onCheck && <RoundButton icon="star" label={phrase(lang, "labelCheck")} onClick={tap(onCheck)} />}
          <RoundButton icon="shield" className={unsaved ? "unsaved" : ""} label={phrase(lang, "labelSafe")} onClick={tap(onSafe)} />
        </>
      }
    >
      <div className="shelf">
        {[...books].sort((a, b) => b.createdAt - a.createdAt).map((b, i) => (
          <div key={b.id} className="spine">
            <BookCard lang={lang} book={b} color={i} onClick={tap(() => onOpen(b))} />
            <button
              className="bin"
              aria-label={phrase(lang, "labelDelete")}
              onClick={() => window.confirm(`${phrase(lang, "labelDelete")}?\n\n${b.pages[0].text}`) && onDelete(b)}
            >
              <Icon name="bin" />
            </button>
          </div>
        ))}
        <BookCard lang={lang} book={sample} onClick={tap(() => onOpen(sample))} />
      </div>
    </Screen>
  );
}

export function BookCard({ lang, book, color = 0, onClick }: { lang: LangCode; book: Book; color?: number; onClick: () => void }) {
  return (
    <button className={book.sample ? "book sample" : `book c${color % 4}`} lang={book.lang} onClick={onClick}>
      {book.sample && <small>{phrase(lang, "labelSample")}</small>}
      {book.photo && <Cover id={book.id} />}
      <span>{book.pages[0].text}</span>
    </button>
  );
}

/** The photo a book was made from, so it can be found without reading. */
function Cover({ id }: { id: string }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let made: string | undefined;
    let current = true;
    loadAudio(`${id}/cover`)
      .then((photo) => {
        if (photo && current) setUrl((made = URL.createObjectURL(photo)));
      })
      .catch(() => {});
    return () => {
      current = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [id]);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img className="cover" src={url} alt="" /> : null;
}
