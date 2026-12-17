import { useLayoutEffect, useState } from "react";

const storageKey = "totonoiri-appearance";
const darkPreference = "(prefers-color-scheme: dark)";

export const appearanceChoices = { system: "端末に合わせる", light: "ライト", dark: "ダーク" } as const;
export type Appearance = keyof typeof appearanceChoices;

export function readAppearance(): Appearance {
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (saved === "light" || saved === "dark") return saved;
  } catch { /* The browser may disable local storage. */ }
  return "system";
}

export function applyAppearance(appearance: Appearance) {
  const systemDark = window.matchMedia?.(darkPreference).matches ?? false;
  document.documentElement.dataset.totonoiTheme = appearance === "system" ? systemDark ? "dark" : "light" : appearance;
}

export function useAppearance() {
  const [appearance, setAppearance] = useState(readAppearance);

  useLayoutEffect(() => {
    const update = () => applyAppearance(appearance);
    update();
    if (appearance !== "system") return;
    const preference = window.matchMedia?.(darkPreference);
    preference?.addEventListener("change", update);
    return () => preference?.removeEventListener("change", update);
  }, [appearance]);

  function changeAppearance(next: Appearance) {
    setAppearance(next);
    try {
      if (next === "system") window.localStorage.removeItem(storageKey);
      else window.localStorage.setItem(storageKey, next);
    } catch { /* The selection still applies to the current session. */ }
  }

  return { appearance, changeAppearance };
}
