"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getAppearance, setAppearance, subscribeAppearance, type Appearance } from "@/lib/appearance";

const options = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
] as const;

function serverAppearance(): Appearance {
  return "system";
}

export function AppearanceMenu() {
  const appearance = useSyncExternalStore(subscribeAppearance, getAppearance, serverAppearance);
  const Icon = appearance === "dark" ? Moon : appearance === "light" ? Sun : Monitor;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="fs-icon-button appearance-button" aria-label="Appearance" title="Appearance">
          <Icon aria-hidden="true" size={19} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="file-menu appearance-menu">
        <DropdownMenuRadioGroup value={appearance} onValueChange={(value) => {
          if (value === "light" || value === "dark" || value === "system") setAppearance(value);
        }}>
          {options.map(({ value, label, Icon }) => (
            <DropdownMenuRadioItem key={value} value={value}><Icon aria-hidden="true" size={16} />{label}</DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
