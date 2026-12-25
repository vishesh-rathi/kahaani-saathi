// One audio element for the whole app: phones only let an element play by itself
// after the person has tapped, so the same one is reused from the first tap on.
let element: HTMLAudioElement | undefined;
let finish: ((completed: boolean) => void) | undefined;

const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";

/** Call inside the first tap so later sounds may start without one. */
export function unlock() {
  if (element) return;
  element = new Audio(SILENCE);
  element.play().catch(() => {});
}

/** Plays a sound to the end. Resolves to false if it was stopped, replaced or could not play. */
export function play(source: string | Blob): Promise<boolean> {
  stop();
  const audio = (element ??= new Audio());
  const url = typeof source === "string" ? source : URL.createObjectURL(source);
  return new Promise((resolve) => {
    const done = (completed: boolean) => {
      if (finish !== done) return;
      finish = undefined;
      audio.onended = audio.onerror = null;
      if (typeof source !== "string") URL.revokeObjectURL(url);
      resolve(completed);
    };
    finish = done;
    audio.onended = () => done(true);
    audio.onerror = () => done(false);
    audio.src = url;
    audio.play().catch(() => done(false));
  });
}

export function stop() {
  element?.pause();
  finish?.(false);
}
