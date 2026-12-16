"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { FolderClosed, LayoutGrid, List, PanelLeftClose, PanelLeftOpen, RotateCcw, Search, Star, Trash2, X } from "lucide-react";
import { FileGlyph, fileTypeLabel, type FileKind } from "@/components/global/file-glyph";

type SampleFile = {
  name: string;
  type: FileKind;
  date: string;
  size: string;
  starred?: boolean;
  trashed?: boolean;
};

const sampleFiles: SampleFile[] = [
  { name: "Project brief.pdf", type: "pdf", date: "Today", size: "1.2 MB", starred: true },
  { name: "Team budget.csv", type: "csv", date: "Yesterday", size: "48 KB" },
  { name: "Moodboard.png", type: "image", date: "Nov 28", size: "2.6 MB", starred: true },
  { name: "Meeting notes.pdf", type: "pdf", date: "Nov 24", size: "830 KB" },
  { name: "Research exports.csv", type: "csv", date: "Nov 22", size: "62 KB" },
  { name: "Workshop photo.jpg", type: "image", date: "Nov 21", size: "1.8 MB" },
  { name: "First draft.pdf", type: "pdf", date: "Nov 20", size: "275 KB", trashed: true },
];

const views = [
  { key: "all", label: "All files", Icon: FolderClosed },
  { key: "favorites", label: "Favorites", Icon: Star },
  { key: "trash", label: "Trash", Icon: Trash2 },
] as const;

export function WorkspacePreview() {
  const [files, setFiles] = useState(sampleFiles);
  const [view, setView] = useState<(typeof views)[number]["key"]>("all");
  const [search, setSearch] = useState("");
  const [grid, setGrid] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const SidebarIcon = sidebarOpen ? PanelLeftClose : PanelLeftOpen;
  const [selectedName, setSelectedName] = useState<string>();
  const [notice, setNotice] = useState("");
  const selectedRow = useRef<HTMLButtonElement | null>(null);
  const focusDetails = useCallback((panel: HTMLElement | null) => panel?.focus(), []);

  function closeDetails() {
    setSelectedName(undefined);
    selectedRow.current?.focus();
  }

  const glint = useRef<HTMLSpanElement>(null);
  const frame = useRef(0);
  // The server-rendered input can receive text before the preview hydrates.
  const restoreSearch = useCallback((input: HTMLInputElement | null) => {
    if (input?.value) setSearch(input.value);
  }, []);

  useEffect(() => () => window.cancelAnimationFrame(frame.current), []);

  function moveGlint(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const { clientX, clientY, currentTarget } = event;
    window.cancelAnimationFrame(frame.current);
    frame.current = window.requestAnimationFrame(() => {
      const element = glint.current;
      if (!element) return;
      const bounds = currentTarget.getBoundingClientRect();
      element.style.transform = `translate3d(${clientX - bounds.left}px, ${clientY - bounds.top}px, 0) translate(-50%, -50%)`;
      element.style.opacity = "1";
    });
  }

  function hideGlint() {
    window.cancelAnimationFrame(frame.current);
    if (glint.current) glint.current.style.opacity = "";
  }

  const showing = files.filter((file) =>
    (view === "trash" ? file.trashed : !file.trashed && (view !== "favorites" || file.starred)) &&
    file.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const selected = showing.find(({ name }) => name === selectedName);

  function updateSample(file: SampleFile, changes: Pick<SampleFile, "starred" | "trashed">, message: string) {
    setFiles((previous) => previous.map((entry) => entry.name === file.name ? { ...entry, ...changes } : entry));
    setNotice(message);
  }

  return (
    <section id="workspace" className="preview-stage" aria-label="Interactive workspace preview"
      onPointerMove={moveGlint} onPointerLeave={hideGlint}>
      <div className="preview-window">
        <div className="preview-titlebar">
          <button type="button" className="fs-icon-button preview-sidebar-toggle" aria-controls="preview-sidebar"
            aria-expanded={sidebarOpen} aria-label={sidebarOpen ? "Hide preview sidebar" : "Show preview sidebar"}
            onClick={() => setSidebarOpen(!sidebarOpen)}>
            <SidebarIcon size={18} aria-hidden="true" />
          </button>
          <span className="preview-label">Live preview</span>
          <span className="preview-demo-label">Sample files<span> · No sign-in required</span></span>
        </div>
        <div className="preview-body" data-sidebar={sidebarOpen ? "open" : "closed"}>
          <aside className="preview-sidebar" id="preview-sidebar" hidden={!sidebarOpen}>
            <nav aria-label="Preview library">
              {views.map(({ key, label, Icon }) => (
                <button key={key} type="button" aria-pressed={key === view} onClick={() => {
                  setView(key);
                  setSelectedName(undefined);
                  setNotice("");
                }}>
                  <Icon size={16} aria-hidden="true" /> {label}
                </button>
              ))}
            </nav>
          </aside>
          <section className="preview-content" aria-label="Sample documents">
            <div className="preview-content-top">
              <h2>{views.find(({ key }) => key === view)?.label}</h2>
              <label className="fs-search preview-search fs-glass">
                <Search size={15} aria-hidden="true" />
                <input ref={restoreSearch} aria-label="Search sample files" placeholder="Search files" onInput={(event) => {
                  setSearch(event.currentTarget.value);
                  setSelectedName(undefined);
                }} />
              </label>
            </div>
            <div className="preview-list-header">
              <span>
                {showing.length} {showing.length === 1 ? "file" : "files"}
                {!selected && showing.length > 0 && <span className="preview-hint">Select a file for options</span>}
              </span>
              <div className="view-switch fs-glass" role="group" aria-label="Preview layout">
                <button type="button" onClick={() => setGrid(false)} aria-pressed={!grid} aria-label="Preview list view"><List size={16} /></button>
                <button type="button" onClick={() => setGrid(true)} aria-pressed={grid} aria-label="Preview grid view"><LayoutGrid size={15} /></button>
              </div>
            </div>
            <span role="status" className={notice ? "preview-status" : "sr-only"}>{notice}</span>
            {selected && (
              <section className="preview-details fs-glass fs-panel-enter" aria-label="Sample file details" key={selected.name}
                ref={focusDetails} tabIndex={-1} onKeyDown={(event) => {
                  if (event.key === "Escape") closeDetails();
                }}>
                <div className="preview-details-main">
                  <FileGlyph type={selected.type} />
                  <div>
                    <h3>{selected.name}</h3>
                    <p>{fileTypeLabel(selected.type)} · {selected.size}</p>
                  </div>
                  <button type="button" className="fs-icon-button preview-close-details" aria-label="Close sample file"
                    onClick={closeDetails}><X size={16} aria-hidden="true" /></button>
                </div>
                <div className="preview-details-actions">
                  {selected.trashed ? (
                    <button type="button" className="fs-button fs-secondary" onClick={() => {
                      setSelectedName(undefined);
                      updateSample(selected, { trashed: false }, "Sample file restored");
                    }}><RotateCcw size={15} aria-hidden="true" /> Restore sample</button>
                  ) : (
                    <>
                      <button type="button" className="fs-button fs-secondary" aria-pressed={Boolean(selected.starred)}
                        onClick={() => {
                          if (view === "favorites" && selected.starred) setSelectedName(undefined);
                          updateSample(selected, { starred: !selected.starred }, selected.starred ? "Sample removed from Favorites" : "Sample added to Favorites");
                        }}>
                        <Star size={15} aria-hidden="true" /> Favorite sample
                      </button>
                      <button type="button" className="fs-button fs-secondary" onClick={() => {
                        setSelectedName(undefined);
                        updateSample(selected, { trashed: true }, "Sample file moved to Trash");
                      }}><Trash2 size={15} aria-hidden="true" /> Move sample to Trash</button>
                    </>
                  )}
                </div>
              </section>
            )}
            <div className={grid ? "preview-grid" : "preview-file-list"}>
              {!grid && <div className="preview-file-head"><span>Name</span><span>Added</span><span>Size</span></div>}
              {showing.map((file) => (
                <button type="button" className="preview-file" key={file.name}
                  aria-pressed={selectedName === file.name} onClick={(event) => {
                    selectedRow.current = event.currentTarget;
                    setNotice("");
                    setSelectedName((name) => name === file.name ? undefined : file.name);
                  }}>
                  <span className="file-identity">
                    <FileGlyph type={file.type} />
                    <span className="file-title"><strong>{file.name}</strong><small>{fileTypeLabel(file.type)}</small></span>
                    {file.starred && <Star size={13} className="favorite-star" aria-hidden="true" />}
                  </span>
                  <span className="preview-file-date">{file.date}</span>
                  <span className="preview-file-size">{file.size}</span>
                </button>
              ))}
              {showing.length === 0 && <p className="preview-empty" role="status">{search.trim() ? "No sample files match your search." : "No files in this sample view."}</p>}
            </div>
          </section>
        </div>
      </div>
      <div className="preview-glint-boundary" aria-hidden="true">
        <span ref={glint} className="preview-glint" />
      </div>
    </section>
  );
}
