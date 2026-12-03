"use client";

import { useState } from "react";
import { FolderClosed, Layers2, LayoutGrid, List, LockKeyhole, Search, Star, Trash2 } from "lucide-react";
import { FileGlyph, fileTypeLabel, type FileKind } from "@/components/global/file-glyph";

const files: { name: string; type: FileKind; date: string; size: string; starred?: boolean; trashed?: boolean }[] = [
  { name: "Project brief.pdf", type: "pdf", date: "Today", size: "1.2 MB", starred: true },
  { name: "Team budget.csv", type: "csv", date: "Yesterday", size: "48 KB" },
  { name: "Moodboard.png", type: "image", date: "Nov 28", size: "2.6 MB", starred: true },
  { name: "Meeting notes.pdf", type: "pdf", date: "Nov 24", size: "830 KB" },
  { name: "First draft.pdf", type: "pdf", date: "Nov 20", size: "275 KB", trashed: true },
];

const views = [
  { key: "all", label: "All files", Icon: FolderClosed },
  { key: "favorites", label: "Favorites", Icon: Star },
  { key: "trash", label: "Trash", Icon: Trash2 },
] as const;

export function WorkspacePreview() {
  const [view, setView] = useState<(typeof views)[number]["key"]>("all");
  const [search, setSearch] = useState("");
  const [grid, setGrid] = useState(false);
  const showing = files.filter((file) =>
    (view === "trash" ? file.trashed : !file.trashed && (view !== "favorites" || file.starred)) &&
    file.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <div id="workspace" className="preview-stage" aria-label="Interactive workspace preview">
      <div className="preview-window">
        <div className="preview-titlebar">
          <div className="preview-dots" aria-hidden="true"><i /><i /><i /></div>
          <span><LockKeyhole size={12} /> Interactive preview</span>
          <span className="preview-title-spacer" aria-hidden="true" />
        </div>
        <div className="preview-body">
          <aside className="preview-sidebar">
            <div className="preview-workspace"><span><Layers2 size={16} /></span> Studio North</div>
            <p>Library</p>
            <nav aria-label="Preview library">
              {views.map(({ key, label, Icon }) => (
                <button key={key} type="button" aria-pressed={key === view} onClick={() => setView(key)}>
                  <Icon size={16} aria-hidden="true" /> {label}
                </button>
              ))}
            </nav>
          </aside>
          <section className="preview-content" aria-label="Sample documents">
            <div className="preview-content-top">
              <div><div className="crumb">Studio North / Library</div><h2>{views.find(({ key }) => key === view)?.label}</h2></div>
              <label className="fs-search preview-search">
                <Search size={15} aria-hidden="true" />
                <input aria-label="Search sample files" placeholder="Search files" value={search} onChange={(event) => setSearch(event.target.value)} />
              </label>
            </div>
            <div className="preview-list-header">
              <span>{showing.length} {showing.length === 1 ? "file" : "files"}</span>
              <div className="view-switch" role="group" aria-label="Preview layout">
                <button type="button" onClick={() => setGrid(false)} aria-pressed={!grid} aria-label="Preview list view"><List size={16} /></button>
                <button type="button" onClick={() => setGrid(true)} aria-pressed={grid} aria-label="Preview grid view"><LayoutGrid size={15} /></button>
              </div>
            </div>
            <div className={grid ? "preview-grid" : "preview-file-list"}>
              {!grid && <div className="preview-file-head"><span>Name</span><span>Added</span><span>Size</span></div>}
              {showing.map((file) => (
                <div className="preview-file" key={file.name}>
                  <div className="file-identity">
                    <FileGlyph type={file.type} />
                    <span className="file-title"><strong>{file.name}</strong><small>{fileTypeLabel(file.type)}</small></span>
                    {file.starred && <Star size={13} className="favorite-star" aria-label="Favorited" />}
                  </div>
                  <span className="preview-file-date">{file.date}</span>
                  <span className="preview-file-size">{file.size}</span>
                </div>
              ))}
              {showing.length === 0 && <p className="preview-empty" role="status">No sample files match your search.</p>}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
