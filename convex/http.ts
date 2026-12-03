import { httpRouter } from "convex/server";
import { api, internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import {
  cleanFileName,
  getFormat,
  matchesFileContent,
  MAX_FILE_NAME_LENGTH,
  MAX_UPLOAD_BYTES,
} from "./filePolicy";

const http = httpRouter();

http.route({
  path: "/clerk",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const id = request.headers.get("svix-id");
    const timestamp = request.headers.get("svix-timestamp");
    const signature = request.headers.get("svix-signature");
    if (!id || !timestamp || !signature) return new Response("Missing signature", { status: 400 });

    const result = await ctx.runAction(internal.clerk.fulfill, {
      payload: await request.text(),
      headers: { id, timestamp, signature },
    }).catch(() => null);
    if (!result) return new Response("Invalid signature", { status: 400 });

    const issuer = `https://${process.env.CLERK_HOSTNAME}`;
    switch (result.type) {
      case "user.created":
      case "user.updated":
        await ctx.runMutation(internal.users.syncUser, {
          tokenIdentifier: `${issuer}|${result.data.id}`,
          name: [result.data.first_name, result.data.last_name].filter(Boolean).join(" "),
          image: result.data.image_url,
        });
        break;
      case "user.deleted":
        await ctx.runMutation(internal.users.disableUser, {
          tokenIdentifier: `${issuer}|${result.data.id}`,
        });
        break;
      case "organizationMembership.created":
      case "organizationMembership.updated":
      case "organizationMembership.deleted":
        await ctx.runMutation(internal.users.syncMembership, {
          tokenIdentifier: `${issuer}|${result.data.public_user_data.user_id}`,
          orgId: result.data.organization.id,
          role: result.type === "organizationMembership.deleted" ? undefined
            : result.data.role === "org:admin" ? "admin" : "member",
          timestamp: result.timestamp ?? Number(timestamp) * 1000,
        });
        break;
    }
    return new Response(null, { status: 200 });
  }),
});

const uploadHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, X-File-Name, X-Workspace-Id, X-Upload-Id",
  "Access-Control-Max-Age": "600",
};

function uploadError(message: string, status: number) {
  return Response.json({ message }, { status, headers: uploadHeaders });
}

http.route({
  path: "/files/upload",
  method: "OPTIONS",
  handler: httpAction(async () => new Response(null, { status: 204, headers: uploadHeaders })),
});

http.route({
  path: "/files/upload",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    if (!await ctx.auth.getUserIdentity()) return uploadError("Please sign in to upload.", 401);
    const orgId = request.headers.get("x-workspace-id");
    if (!orgId || !await ctx.runQuery(api.files.hasWorkspaceAccess, { orgId })) {
      return uploadError("You do not have access to this workspace.", 403);
    }

    let name: string;
    try {
      name = cleanFileName(decodeURIComponent(request.headers.get("x-file-name") ?? ""));
    } catch {
      return uploadError("The file name is invalid.", 400);
    }
    const format = getFormat(name);
    if (!format || name.length > MAX_FILE_NAME_LENGTH || name.startsWith(".")) {
      return uploadError("Choose a PDF, CSV, PNG, or JPEG file with a valid name.", 400);
    }
    const uploadId = request.headers.get("x-upload-id")?.toLowerCase();
    if (uploadId !== undefined && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(uploadId)) {
      return uploadError("The upload identifier is invalid. Choose the file again.", 400);
    }
    const length = Number(request.headers.get("content-length"));
    if (length > MAX_UPLOAD_BYTES) return uploadError("Files can be up to 10 MB.", 413);

    const buffer = await request.arrayBuffer();
    if (buffer.byteLength > MAX_UPLOAD_BYTES) return uploadError("Files can be up to 10 MB.", 413);
    if (!matchesFileContent(new Uint8Array(buffer), format)) {
      return uploadError("The file content does not match its format.", 415);
    }

    const fileId = await ctx.storage.store(new Blob([buffer], { type: format.mime }));
    try {
      const id = await ctx.runMutation(internal.files.createFile, {
        name, orgId, fileId, uploadId, types: format.type,
        mime: format.mime, size: buffer.byteLength, extension: name.split(".").at(-1)!.toLowerCase(),
      });
      return Response.json({ id }, { status: 201, headers: uploadHeaders });
    } catch (error) {
      await ctx.runMutation(internal.files.discardUnreferencedUpload, { storageId: fileId });
      if (error instanceof Error && error.message.includes("access to this workspace")) {
        return uploadError("You do not have access to this workspace.", 403);
      }
      return uploadError("Unable to save the file. Try again.", 500);
    }
  }),
});

http.route({
  path: "/files/content",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    if (!await ctx.auth.getUserIdentity()) return new Response(null, { status: 401 });

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const file = id ? await ctx.runQuery(internal.files.getFileForDownload, { fileId: id }) : null;
    if (!file) return new Response(null, { status: 404 });

    const blob = await ctx.storage.get(file.storageId);
    if (!blob) return new Response(null, { status: 404 });

    const allowedTypes = ["image/png", "image/jpeg", "application/pdf", "text/csv"];
    const mime = file.mime && allowedTypes.includes(file.mime) ? file.mime : "application/octet-stream";
    const extension = file.extension ?? (file.types === "image"
      ? (blob.type === "image/jpeg" ? "jpg" : blob.type === "image/png" ? "png" : "")
      : file.types);
    const cleanName = cleanFileName(file.name) || "file";
    const name = extension && !cleanName.toLowerCase().endsWith(`.${extension}`)
      ? `${cleanName}.${extension}`
      : cleanName;
    const mode = searchParams.has("download") || mime === "application/octet-stream" ? "attachment" : "inline";
    const encodedName = encodeURIComponent(name).replace(/['()*]/g, (char) =>
      `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
    return new Response(blob, {
      headers: {
        "Content-Type": mime,
        "Content-Disposition": `${mode}; filename*=UTF-8''${encodedName}`,
        "Cache-Control": "private, no-store",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }),
});

export default http;
