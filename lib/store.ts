import type { Book } from "./types";

// Books and recordings stay in this browser. There is no server-side copy.
let opening: Promise<IDBDatabase> | undefined;

function open(): Promise<IDBDatabase> {
  return (opening ??= new Promise((resolve, reject) => {
    // The app's first name. Changing it would leave every family's books behind.
    const request = indexedDB.open("kahaani-saathi", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("books", { keyPath: "id" });
      request.result.createObjectStore("audio");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }));
}

async function run<T>(store: "books" | "audio", mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const request = work(tx.objectStore(store));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export const listBooks = () => run<Book[]>("books", "readonly", (s) => s.getAll());
export const saveBook = (book: Book) => run("books", "readwrite", (s) => s.put(book));
export const saveAudio = (key: string, blob: Blob) => run("audio", "readwrite", (s) => s.put(blob, key));
export const loadAudio = (key: string) => run<Blob | undefined>("audio", "readonly", (s) => s.get(key));

export async function deleteBook(id: string) {
  await run("books", "readwrite", (s) => s.delete(id));
  await run("audio", "readwrite", (s) => s.delete(IDBKeyRange.bound(`${id}/`, `${id}/\uffff`)));
}
