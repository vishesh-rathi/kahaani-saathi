import { findLanguage } from "./languages";
import { SAMPLES } from "./sample";
import { listBooks, loadAudio, saveAudio, saveBook } from "./store";
import type { Book, Page, Practice } from "./types";

// One file holds a family's books, their own recordings and the child's progress.
// The app's spoken pages are left out: they are made again when needed.
const MARK = "family-books";
const LARGEST = 200 * 1024 * 1024;

interface Backup {
  mark: string;
  version: number;
  books: unknown[];
  /** Recordings and covers, as data URLs. */
  clips: Record<string, unknown>;
}

const asDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

const clipIds = (book: Book) => [...Array.from({ length: book.recordings }, (_, i) => `a${i}`), ...(book.photo ? ["cover"] : [])];

/** Makes the file. It is plain text because phones only share certain kinds of file. */
export async function makeBackup(date: string): Promise<File> {
  const books = await listBooks();
  const clips: Record<string, string> = {};
  for (const book of books) {
    for (const id of clipIds(book)) {
      const clip = await loadAudio(`${book.id}/${id}`);
      if (clip) clips[`${book.id}/${id}`] = await asDataUrl(clip);
    }
  }
  const backup: Backup = { mark: MARK, version: 1, books, clips };
  return new File([JSON.stringify(backup)], `my-books-${date}.txt`, { type: "text/plain" });
}

/** Brings books back from a file. A book already here is only replaced by one that was read more recently. */
export async function restoreBackup(file: File): Promise<number> {
  if (file.size > LARGEST) throw new Error("file is too big");
  const backup = JSON.parse(await file.text()) as Partial<Backup> | null;
  if (backup?.mark !== MARK || backup.version !== 1 || !Array.isArray(backup.books)) throw new Error("not a backup");
  const here = new Map((await listBooks()).map((b) => [b.id, b]));
  let restored = 0;
  for (const raw of backup.books) {
    const book = readBook(raw);
    if (!book) continue;
    restored++;
    const mine = here.get(book.id);
    if (mine && lastUsed(mine) >= lastUsed(book)) continue;
    for (const id of clipIds(book)) {
      const clip = fromDataUrl(backup.clips?.[`${book.id}/${id}`]);
      if (clip) await saveAudio(`${book.id}/${id}`, clip);
    }
    await saveBook(book);
  }
  if (restored === 0) throw new Error("no books in the file");
  return restored;
}

const lastUsed = (b: Book) => [b.finishedOn ?? "", b.lastVisitOn ?? "", ...Object.values(b.practice ?? {}).map((p) => p.seen)].sort().at(-1)!;

function fromDataUrl(value: unknown): Blob | undefined {
  const parts = typeof value === "string" ? /^data:((?:audio|video|image)\/[\w.+-]+(?:;codecs=[\w.,"-]+)?);base64,([\w+/=]+)$/.exec(value) : null;
  if (!parts) return undefined;
  return new Blob([Uint8Array.from(atob(parts[2]), (c) => c.charCodeAt(0))], { type: parts[1] });
}

// A file from outside is never trusted: each book is rebuilt from the parts we know.
type Raw = Record<string, unknown>;
const isRaw = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) ? v : undefined);
const text = (v: unknown, longest: number): v is string => typeof v === "string" && v.trim() !== "" && v.length <= longest;
const count = (v: unknown, most: number) => (Number.isInteger(v) && (v as number) >= 0 ? Math.min(v as number, most) : 0);
const id = (v: unknown): v is string => typeof v === "string" && /^[\w-]{1,64}$/.test(v);

function readBook(raw: unknown): Book | undefined {
  if (!isRaw(raw) || !id(raw.id) || !Array.isArray(raw.pages)) return undefined;
  const lang = findLanguage(raw.lang);
  const example = SAMPLES.find((s) => s.id === raw.id);
  const pages: Page[] = raw.pages
    .filter((p): p is Raw => isRaw(p) && id(p.id) && text(p.text, 300))
    .slice(0, 200)
    .map((p) => ({ id: p.id as string, text: p.text as string, answer: Number.isInteger(p.answer) ? (p.answer as number) : -1 }));
  if (!lang || pages.length === 0) return undefined;
  return {
    id: raw.id,
    lang: lang.code,
    createdAt: Number.isFinite(raw.createdAt) ? (raw.createdAt as number) : Date.now(),
    pages,
    newLines: Array.isArray(raw.newLines) ? raw.newLines.filter((l) => text(l, 300)).slice(0, 10) : [],
    recordings: count(raw.recordings, 50),
    approved: raw.approved === true,
    finishedOn: day(raw.finishedOn),
    lastVisitOn: day(raw.lastVisitOn),
    lastForgotten: Array.isArray(raw.lastForgotten) ? raw.lastForgotten.filter(id).slice(0, 5) : [],
    practice: isRaw(raw.practice) ? readPractice(raw.practice) : undefined,
    ...(example && { sample: true }),
    ...(raw.photo === true && { photo: true }),
  };
}

function readPractice(raw: Raw): Record<string, Practice> {
  return Object.fromEntries(
    Object.entries(raw).flatMap(([key, p]) => {
      if (!id(key) || !isRaw(p)) return [];
      const [due, seen] = [day(p.due), day(p.seen)];
      if (!due || !seen) return [];
      return [[key, { step: count(p.step, 3), due, seen, words: Array.isArray(p.words) ? p.words.filter((w) => text(w, 60)).slice(0, 2) : [] }]];
    }),
  );
}
