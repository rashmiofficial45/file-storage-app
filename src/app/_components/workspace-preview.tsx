"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { FolderClosed, LayoutGrid, List, PanelLeftClose, PanelLeftOpen, RotateCcw, Search, Star, Trash2, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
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
  const reducedMotion = useReducedMotion();
  const SidebarIcon = sidebarOpen ? PanelLeftClose : PanelLeftOpen;
  const [selectedName, setSelectedName] = useState<string>();
  const [notice, setNotice] = useState("");
  const glint = useRef<HTMLSpanElement>(null);
  const frame = useRef(0);

  useEffect(() => () => window.cancelAnimationFrame(frame.current), []);

  function moveGlint(event: PointerEvent<HTMLDivElement>) {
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
    <div id="workspace" className="preview-stage" aria-label="Interactive workspace preview"
      onPointerMove={moveGlint} onPointerLeave={hideGlint}>
      <div className="preview-window fs-glass">
        <div className="preview-titlebar">
          <button type="button" className="fs-icon-button fs-glass preview-sidebar-toggle" aria-controls="preview-sidebar"
            aria-expanded={sidebarOpen} aria-label={sidebarOpen ? "Hide preview sidebar" : "Show preview sidebar"}
            onClick={() => setSidebarOpen(!sidebarOpen)}>
            <SidebarIcon size={18} aria-hidden="true" />
          </button>
          <span>FileStore preview</span>
          <span className="preview-demo-label">Sample files</span>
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
                <input aria-label="Search sample files" placeholder="Search files" value={search} onChange={(event) => {
                  setSearch(event.target.value);
                  setSelectedName(undefined);
                }} />
              </label>
            </div>
            <div className="preview-list-header">
              <span>{showing.length} {showing.length === 1 ? "file" : "files"}</span>
              <div className="view-switch fs-glass" role="group" aria-label="Preview layout">
                <button type="button" onClick={() => setGrid(false)} aria-pressed={!grid} aria-label="Preview list view"><List size={16} /></button>
                <button type="button" onClick={() => setGrid(true)} aria-pressed={grid} aria-label="Preview grid view"><LayoutGrid size={15} /></button>
              </div>
            </div>
            <span role="status" className={notice ? "preview-status" : "sr-only"}>{notice}</span>
            {selected && (
              <motion.section className="preview-details fs-glass" aria-label="Sample file details" key={selected.name}
                initial={reducedMotion ? false : { opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, ease: "easeOut" }}>
                <div className="preview-details-main">
                  <FileGlyph type={selected.type} />
                  <div>
                    <h3>{selected.name}</h3>
                    <p>{fileTypeLabel(selected.type)} · {selected.size}</p>
                  </div>
                  <button type="button" className="fs-icon-button preview-close-details" aria-label="Close sample file"
                    onClick={() => setSelectedName(undefined)}><X size={16} aria-hidden="true" /></button>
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
              </motion.section>
            )}
            <div className={grid ? "preview-grid" : "preview-file-list"}>
              {!grid && <div className="preview-file-head"><span>Name</span><span>Added</span><span>Size</span></div>}
              {showing.map((file) => (
                <button type="button" className="preview-file" key={file.name} aria-label={`Inspect ${file.name}`}
                  aria-pressed={selectedName === file.name} onClick={() => {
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
      <span ref={glint} className="preview-glint" aria-hidden="true" />
    </div>
  );
}
