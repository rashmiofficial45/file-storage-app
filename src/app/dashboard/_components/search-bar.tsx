"use client";

import { useEffect, useRef } from "react";
import { Search, X } from "lucide-react";

export function SearchBar({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
        event.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    };
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  return (
    <div className="fs-search workspace-search">
      <Search size={18} aria-hidden="true" />
      <input ref={input} type="search" aria-label="Search files" placeholder="Search files"
        maxLength={200} value={value} onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => { if (event.key === "Escape") onChange(""); }} />
      {value
        ? <button type="button" className="clear-search" onClick={() => { onChange(""); input.current?.focus(); }} aria-label="Clear search"><X size={15} /></button>
        : <kbd aria-hidden="true">⌘ K</kbd>}
    </div>
  );
}
