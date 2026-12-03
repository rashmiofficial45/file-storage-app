import type { FunctionReturnType } from "convex/server";
import type { api } from "../../../../convex/_generated/api";

export type FileEntry = FunctionReturnType<typeof api.files.getFiles>[number];

export const fileDate = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function fileSize(bytes?: number) {
  if (bytes === undefined) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function fileHref(file: FileEntry, download = false) {
  return `/api/files/${file._id}${download ? "?download=1" : ""}`;
}
