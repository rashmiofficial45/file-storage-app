"use client";

import { useDeferredValue, useState } from "react";
import { useOrganization, useUser } from "@clerk/nextjs";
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

export default function FileBrowser({ view }: { view: View }) {
  const { user } = useUser();
  const { organization } = useOrganization();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const workspaceId = organization?.id ?? user?.id;

  return (
    <WorkspaceFiles key={`${workspaceId ?? "loading"}-${view}`} view={view}
      orgId={isAuthenticated ? workspaceId : undefined} loading={isLoading || !user} />
  );
}

function WorkspaceFiles({ view, orgId, loading }: {
  view: View; orgId?: string; loading: boolean;
}) {
  const { open: searchOpen, query, setQuery } = useWorkspaceSearch();
  const [type, setType] = useState<FileFilter>("");
  const [sort, setSort] = useState<Sort>("newest");
  const [layout, setLayout] = useState<"list" | "grid">("list");
  const deferredQuery = useDeferredValue(query.trim());
  const access = useQuery(api.files.hasWorkspaceAccess, orgId ? { orgId } : "skip");
  const data = useQuery(api.files.getFiles, orgId && access ? {
    orgId,
    query: deferredQuery || undefined,
    type: type || undefined,
    favourites: view === "favorites",
    deletedOnly: view === "trash",
  } : "skip");
  const files = data ? [...data] : [];
  if (sort === "name") files.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true }));
  if (sort === "oldest") files.reverse();

  const { title, empty, detail, Icon } = labels[view];
  const waiting = loading || (orgId && access === undefined);
  const canBrowse = Boolean(orgId && access);
  const hasFilters = Boolean(deferredQuery.trim() || type);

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
      ) : (
        <>
          <div className="workspace-toolbar">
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
              {data ? `${files.length} ${files.length === 1 ? "file" : "files"}` : "Loading files…"}
            </div>
          </div>
          {data === undefined ? (
            <div className="fs-surface files-loading" aria-busy="true" aria-label="Loading results">
              {[0, 1, 2].map((i) => <span key={i} />)}
            </div>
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
        </>
      )}
    </div>
  );
}
