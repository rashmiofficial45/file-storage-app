import { auth } from "@clerk/nextjs/server";
import { convexSiteUrl } from "@/lib/convex-site";

export async function GET(request: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const { getToken, userId } = await auth();
  if (!userId) return new Response(null, { status: 401 });

  const { fileId } = await params;
  if (!/^[a-z0-9]{1,128}$/i.test(fileId)) return new Response(null, { status: 404 });
  const token = await getToken({ template: "convex" }).catch(() => null);
  if (!token) return new Response("Unable to authorize the file.", { status: 401 });

  try {
    const upstream = new URL("/files/content", convexSiteUrl());
    upstream.searchParams.set("id", fileId);
    if (new URL(request.url).searchParams.has("download")) upstream.searchParams.set("download", "1");
    const file = await fetch(upstream, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      redirect: "error",
    });
    if (!file.ok) return new Response(null, { status: file.status === 404 ? 404 : 502 });

    const headers = new Headers({ "Cache-Control": "private, no-store" });
    for (const name of ["content-type", "content-disposition", "content-security-policy", "x-content-type-options"]) {
      const value = file.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new Response(file.body, { headers });
  } catch {
    return new Response("Unable to load the file.", { status: 502 });
  }
}
