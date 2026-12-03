import { auth } from "@clerk/nextjs/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../../../convex/_generated/api";
import FileBrowser, { type WorkspaceSnapshot } from "../_components/file-browser";

async function getWorkspaceSnapshot(): Promise<WorkspaceSnapshot | undefined> {
  const { userId, orgId, getToken } = await auth();
  if (!userId) return;

  const workspaceId = orgId ?? userId;
  try {
    const token = await getToken({ template: "convex" });
    if (!token) return;

    const client = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!, {
      auth: token,
      fetch: (input, init) => fetch(input, {
        ...init,
        cache: "no-store",
        signal: AbortSignal.timeout(1500),
      }),
    });
    const files = await client.query(api.files.browseWorkspace, { orgId: workspaceId });
    return { userId, workspaceId, files };
  } catch {
    // The live subscription still loads the workspace if the initial query fails.
  }
}

export const metadata = { title: "All files" };

export default async function FilesPage() {
  return <FileBrowser view="files" initial={await getWorkspaceSnapshot()} />;
}
