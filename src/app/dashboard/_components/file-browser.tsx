"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useConvexAuth, useQuery } from "convex/react";
import { ChevronDown, FolderClosed, FolderSearch, LayoutGrid, List, LockKeyhole, Star, Trash2 } from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import { TRASH_RETENTION_DAYS } from "../../../../convex/filePolicy";
import FileCard from "./file-card";
import { DataTable } from "./data-table";
import { SearchBar, useWorkspaceSearch } from "./search-bar";
import UploadButton from "./upload-button";
import type { FileEntry } from "./file-entry";

const labels = {
  files: { title: "All files", empty: "Your workspace is ready", detail: "Upload a PDF, spreadsheet, or image to begin.", Icon: FolderClosed },
  favorites: { title: "Favorites", empty: "No favorites yet", detail: "Open a file’s actions and choose Add to Favorites.", Icon: Star },
  trash: { title: "Trash", description: `Files stay here for ${TRASH_RETENTION_DAYS} days before they’re permanently deleted.`, empty: "Trash is empty", detail: "Files you move to Trash will appear here.", Icon: Trash2 },
};

type View = keyof typeof labels;
type FileFilter = FileEntry["types"] | "";
type Sort = "newest" | "oldest" | "name";

export type WorkspaceSnapshot = {
  userId: string;
  workspaceId: string;
  files: FileEntry[] | null;
};

export default function FileBrowser({ view, initial }: { view: View; initial?: WorkspaceSnapshot }) {
  const { isLoaded, orgId, userId } = useAuth();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const workspaceId = orgId ?? userId ?? undefined;
  const matchesSession = initial && initial.userId === userId && initial.workspaceId === workspaceId;
  // An empty state can paint before Clerk loads. File names wait for a matching client session.
  const canShowEmptySnapshot = !isLoaded && initial?.files?.length === 0;
  const initialFiles = matchesSession || canShowEmptySnapshot ? initial?.files : undefined;
  const renderedWorkspace = canShowEmptySnapshot ? initial.workspaceId : workspaceId;

  return (
    <WorkspaceFiles key={`${renderedWorkspace ?? "loading"}-${view}`} view={view}
      orgId={isAuthenticated ? workspaceId : undefined} loading={isLoading || !isLoaded}
      initialFiles={initialFiles} />
  );
}

function WorkspaceFiles({ view, orgId, loading, initialFiles }: {
  view: View; orgId?: string; loading: boolean; initialFiles?: FileEntry[] | null;
}) {
  const { open: searchOpen, query, setQuery } = useWorkspaceSearch();
  const [type, setType] = useState<FileFilter>("");
  const [sort, setSort] = useState<Sort>("newest");
  const [layout, setLayout] = useState<"list" | "grid">("list");
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());
  const liveFiles = useQuery(api.files.browseWorkspace, orgId ? {
    orgId,
    favourites: view === "favorites",
    deletedOnly: view === "trash",
  } : "skip");
  const data = liveFiles === undefined ? initialFiles : liveFiles;
  const files = useMemo(() => {
    const matches = data?.filter((file) =>
      (!type || file.types === type) &&
      (!deferredQuery || file.name.toLowerCase().includes(deferredQuery)),
    ) ?? [];
    if (sort === "name") matches.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true }));
    if (sort === "oldest") matches.reverse();
    return matches;
  }, [data, deferredQuery, sort, type]);

  const { title, empty, detail, Icon } = labels[view];
  const waiting = data === undefined && (loading || Boolean(orgId));
  const canBrowse = Array.isArray(data);
  const hasFilters = Boolean(deferredQuery || type);

  return (
    <div className="workspace-page">
      <div className="workspace-heading">
        <div>
          <h1>{title}</h1>
          {view === "trash" && <p>{labels.trash.description}</p>}
        </div>
        {canBrowse && orgId && view !== "trash" && <UploadButton orgId={orgId} />}
      </div>

      {searchOpen && <SearchBar />}

      {(waiting || canBrowse) && (
        <div className="workspace-toolbar" data-loading={waiting || undefined}>
          <div className="filter-group">
            <label className="filter-select fs-glass">
              <select aria-label="Filter by file type" value={type} onChange={(event) => setType(event.target.value as FileFilter)}>
                <option value="">All formats</option><option value="pdf">PDF</option><option value="csv">CSV</option><option value="image">Images</option>
              </select>
              <ChevronDown size={15} aria-hidden="true" />
            </label>
            <label className="filter-select fs-glass">
              <select aria-label="Sort files" value={sort} onChange={(event) => setSort(event.target.value as Sort)}>
                <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Name A–Z</option>
              </select>
              <ChevronDown size={15} aria-hidden="true" />
            </label>
            <div className="view-switch fs-glass" role="group" aria-label="File layout">
              <button type="button" onClick={() => setLayout("list")} aria-pressed={layout === "list"} aria-label="List view"><List size={18} /></button>
              <button type="button" onClick={() => setLayout("grid")} aria-pressed={layout === "grid"} aria-label="Grid view"><LayoutGrid size={17} /></button>
            </div>
          </div>
          <div className="results-meta" role="status">
            {`${files.length} ${files.length === 1 ? "file" : "files"}`}
          </div>
        </div>
      )}

      {waiting ? (
        <div className="fs-surface workspace-loading" role="status">
          <span className="workspace-spinner" aria-hidden="true" />
          Loading workspace…
        </div>
      ) : !canBrowse ? (
        <section className="fs-surface file-empty">
          <span className="file-empty-icon"><LockKeyhole size={28} /></span>
          <h2>Workspace unavailable</h2>
          <p>Check that you have access, or try switching to your personal workspace. A newly joined workspace may take a moment to sync.</p>
        </section>
      ) : files.length === 0 ? (
        <div className="fs-surface file-empty">
          <span className="file-empty-icon">{hasFilters ? <FolderSearch size={28} /> : <Icon size={28} />}</span>
          <h2>{hasFilters ? "No matching files" : empty}</h2>
          <p>{hasFilters ? "Try a different name or format." : detail}</p>
          {hasFilters && <button className="fs-button fs-secondary" type="button" onClick={() => { setQuery(""); setType(""); }}>Clear filters</button>}
        </div>
      ) : layout === "list" ? (
        <DataTable files={files} trash={view === "trash"} />
      ) : (
        <div className="library-grid">{files.map((file) => <FileCard key={file._id} file={file} />)}</div>
      )}
    </div>
  );
}
