import { useSyncExternalStore } from "react";
import { getFunctionName, type FunctionReference } from "convex/server";

type SampleFile = {
  _id: string;
  _creationTime: number;
  name: string;
  types: "pdf" | "csv" | "image";
  size: number;
  author: string;
  canManage: boolean;
  isFavourited: boolean;
  shouldDelete: boolean;
  deletedAt?: number;
};

const samples: SampleFile[] = [
  { _id: "brief", _creationTime: 1784217600000, name: "Project brief.pdf", types: "pdf", size: 1_280_400, author: "Jamie Davis", canManage: true, isFavourited: true, shouldDelete: false },
  { _id: "budget", _creationTime: 1784131200000, name: "Team budget.csv", types: "csv", size: 49_152, author: "Avery Quinn", canManage: false, isFavourited: false, shouldDelete: false },
  { _id: "moodboard", _creationTime: 1784044800000, name: "Moodboard.png", types: "image", size: 3_144_567, author: "Jamie Davis", canManage: true, isFavourited: false, shouldDelete: false },
  { _id: "meeting", _creationTime: 1783958400000, name: "Meeting notes.pdf", types: "pdf", size: 763_000, author: "Jamie Davis", canManage: true, isFavourited: false, shouldDelete: false },
  { _id: "photo", _creationTime: 1783915200000, name: "Workshop.photo.JPEG", types: "image", size: 420_800, author: "Jamie Davis", canManage: true, isFavourited: false, shouldDelete: false },
];

const stateKey = "filestore-dashboard-fixture";
const stored = window.sessionStorage.getItem(stateKey);
let files: SampleFile[] = stored ? JSON.parse(stored) : samples;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useConvexAuth() {
  const isLoading = new URLSearchParams(window.location.search).has("auth-pending");
  return { isAuthenticated: !isLoading, isLoading };
}

export function useQuery(
  ref: FunctionReference<"query">,
  args: "skip" | { query?: string; type?: string; favourites?: boolean; deletedOnly?: boolean },
) {
  const snapshot = useSyncExternalStore(subscribe, () => files);
  if (args === "skip") return undefined;
  if (getFunctionName(ref) !== "files:browseWorkspace") throw new Error("Unexpected dashboard query");
  const params = new URLSearchParams(window.location.search);
  if (params.has("access-denied")) return null;
  if (params.has("empty")) return [];
  return snapshot.filter((file) =>
    file.shouldDelete === Boolean(args.deletedOnly) &&
    (!args.favourites || file.isFavourited) &&
    (!args.type || file.types === args.type) &&
    (!args.query || file.name.toLowerCase().includes(args.query.toLowerCase())),
  );
}

export function useMutation(ref: FunctionReference<"mutation">) {
  return async ({ fileId }: { fileId: string }) => {
    const action = getFunctionName(ref);
    files = files.map((file) => {
      if (file._id !== fileId) return file;
      if (action === "files:deleteFile") return { ...file, shouldDelete: true, deletedAt: Date.now() };
      if (action === "files:restoreFile") return { ...file, shouldDelete: false, deletedAt: undefined };
      return { ...file, isFavourited: !file.isFavourited };
    });
    window.sessionStorage.setItem(stateKey, JSON.stringify(files));
    listeners.forEach((listener) => listener());
  };
}
