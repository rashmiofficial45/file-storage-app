export type Appearance = "light" | "dark";

const storageKey = "filestore-appearance";
const changeEvent = "filestore:appearance";

export function initializeAppearance(key: string, eventName: string) {
  const root = document.documentElement;

  function applyColorScheme() {
    root.classList.toggle("dark", root.dataset.theme === "dark");
  }

  function readStoredTheme() {
    let saved: string | null = null;
    try { saved = localStorage.getItem(key); } catch {}
    root.dataset.theme = saved === "dark" ? "dark" : "light";
  }

  readStoredTheme();
  applyColorScheme();
  window.addEventListener(eventName, applyColorScheme);
  window.addEventListener("storage", (event) => {
    if (event.key === key || event.key === null) {
      readStoredTheme();
      window.dispatchEvent(new Event(eventName));
    }
  });
}

export const appearanceScript = `(${initializeAppearance.toString()})(${JSON.stringify(storageKey)},${JSON.stringify(changeEvent)});`;

export function getAppearance(): Appearance {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function setAppearance(appearance: Appearance) {
  document.documentElement.dataset.theme = appearance;
  try { localStorage.setItem(storageKey, appearance); } catch {}
  window.dispatchEvent(new Event(changeEvent));
}

export function subscribeAppearance(listener: () => void) {
  window.addEventListener(changeEvent, listener);
  return () => window.removeEventListener(changeEvent, listener);
}

export function restoreAppearance() {
  initializeAppearance(storageKey, changeEvent);
}
