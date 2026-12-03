"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

const searchId = "workspace-search";
const triggerId = "workspace-search-trigger";

type WorkspaceSearchState = {
  open: boolean;
  query: string;
  setQuery: (query: string) => void;
  show: () => void;
  close: () => void;
};

const WorkspaceSearch = createContext<WorkspaceSearchState | null>(null);

export function useWorkspaceSearch() {
  const search = useContext(WorkspaceSearch);
  if (!search) throw new Error("Workspace search controls are missing");
  return search;
}

export function WorkspaceSearchControls({ children, scope }: { children: ReactNode; scope: string }) {
  const [state, setState] = useState({ scope, open: false, query: "" });
  if (state.scope !== scope) setState({ scope, open: false, query: "" });

  function show() {
    setState((current) => ({ ...current, open: true }));
  }

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.shiftKey ||
          (!event.metaKey && !event.ctrlKey) || event.key.toLowerCase() !== "f") return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"]')) return;
      event.preventDefault();
      show();
      const input = document.getElementById(searchId);
      if (input instanceof HTMLInputElement) {
        input.focus();
        input.select();
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  function close() {
    setState({ scope, open: false, query: "" });
    document.getElementById(triggerId)?.focus();
  }

  function setQuery(query: string) {
    setState((current) => ({ ...current, query }));
  }

  return (
    <WorkspaceSearch.Provider value={{ open: state.open, query: state.query, setQuery, show, close }}>
      {children}
    </WorkspaceSearch.Provider>
  );
}

export function WorkspaceSearchTrigger() {
  const { open, show, close } = useWorkspaceSearch();
  return (
    <button type="button" id={triggerId} className="fs-glass search-trigger"
      aria-label={open ? "Hide file search" : "Open file search"} aria-expanded={open}
      aria-controls={open ? "workspace-search-panel" : undefined}
      aria-keyshortcuts="Meta+F Control+F" title="Search files (⌘F or Ctrl+F)"
      onClick={open ? close : show}>
      <Search size={17} aria-hidden="true" />
      <kbd aria-hidden="true">⌘ F</kbd>
    </button>
  );
}

export function SearchBar() {
  const { query, setQuery, close } = useWorkspaceSearch();
  const input = useRef<HTMLInputElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => input.current?.focus(), []);

  return (
    <motion.div id="workspace-search-panel" role="search" aria-label="Search workspace files"
      className="fs-search workspace-search fs-glass"
      initial={reducedMotion ? false : { opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          close();
        }
      }}>
      <Search size={19} aria-hidden="true" />
      <input id={searchId} ref={input} type="search" aria-label="Search files" placeholder="Search file names"
        maxLength={200} value={query} onChange={(event) => setQuery(event.target.value)} />
      {query && <button type="button" className="clear-search" onClick={() => { setQuery(""); input.current?.focus(); }}
        aria-label="Clear search"><X size={16} aria-hidden="true" /></button>}
      <button type="button" className="close-search" onClick={close} aria-label="Close search">
        <kbd aria-hidden="true">Esc</kbd>
      </button>
    </motion.div>
  );
}
