"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { getAppearance, setAppearance, subscribeAppearance, type Appearance } from "@/lib/appearance";

function serverAppearance(): Appearance {
  return "light";
}

export function AppearanceToggle() {
  const appearance = useSyncExternalStore(subscribeAppearance, getAppearance, serverAppearance);
  const dark = appearance === "dark";
  const Icon = dark ? Sun : Moon;
  const label = dark ? "Switch to Light mode" : "Switch to Dark mode";

  return (
    <button type="button" className="fs-icon-button fs-glass appearance-button" aria-label={label} title={label}
      onClick={() => setAppearance(dark ? "light" : "dark")}>
      <Icon aria-hidden="true" size={18} />
    </button>
  );
}
