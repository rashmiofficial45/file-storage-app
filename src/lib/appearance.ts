export type Appearance = "system" | "light" | "dark";

const storageKey = "filestore-appearance";
const changeEvent = "filestore:appearance";

export function initializeAppearance(key: string, eventName: string) {
  const root = document.documentElement;
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

  function applyColorScheme() {
    const choice = root.dataset.theme;
    root.classList.toggle("dark", choice === "dark" || (choice !== "light" && systemDark.matches));
  }

  function readStoredTheme() {
    let saved: string | null = null;
    try { saved = localStorage.getItem(key); } catch {}
    root.dataset.theme = saved === "light" || saved === "dark" ? saved : "system";
  }

  readStoredTheme();
  applyColorScheme();
  systemDark.addEventListener("change", applyColorScheme);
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
  const value = document.documentElement.dataset.theme;
  return value === "light" || value === "dark" ? value : "system";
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
