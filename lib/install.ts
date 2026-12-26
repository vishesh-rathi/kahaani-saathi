// Putting the app on the home screen. It also keeps iPhones from clearing the books after a quiet week.
interface InstallEvent extends Event {
  prompt(): Promise<unknown>;
}

let offer: InstallEvent | undefined;

/** Android offers this once, early, so it has to be caught when the app starts. */
export function watchForInstall() {
  const keep = (event: Event) => {
    event.preventDefault();
    offer = event as InstallEvent;
  };
  const forget = () => (offer = undefined);
  addEventListener("beforeinstallprompt", keep);
  addEventListener("appinstalled", forget);
  return () => {
    removeEventListener("beforeinstallprompt", keep);
    removeEventListener("appinstalled", forget);
  };
}

/** "ask": the phone can ask. "explain": an iPhone, where the person has to do it. "no": already there, or not possible. */
export function installWay(): "ask" | "explain" | "no" {
  if (matchMedia("(display-mode: standalone)").matches) return "no";
  if (offer) return "ask";
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
  return apple ? "explain" : "no";
}

export async function askToInstall() {
  const event = offer;
  offer = undefined; // It can only be used once.
  await event?.prompt();
}

/** Asks the browser not to clear the books when the phone runs short of space. */
export function protectBooks() {
  navigator.storage?.persist?.().catch(() => {});
}
