/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { defaultUploadName, MAX_UPLOAD_BYTES, TRASH_RETENTION_MS } from "../../convex/filePolicy";
import schema from "../../convex/schema";

const modules = import.meta.glob("../../convex/**/*.ts");
const workspace = "org_design";
const otherWorkspace = "org_finance";
const issuer = "https://clerk.example.test";
const csv = "item,quantity\nnotebook,2";
const pdf = "%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF";
const png = new Blob([
  Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jK/oAAAAASUVORK5CYII=", "base64"),
]);

async function setup() {
  const backend = convexTest(schema, modules);

  async function addUser(subject: string, orgId: string, role: "admin" | "member") {
    const tokenIdentifier = `${issuer}|${subject}`;
    await backend.mutation(internal.users.syncUser, { tokenIdentifier, name: subject, image: "" });
    await backend.mutation(internal.users.syncMembership, { tokenIdentifier, orgId, role, timestamp: 1 });
    return backend.withIdentity({ issuer, subject });
  }

  const owner = await addUser("user_owner", workspace, "member");
  const admin = await addUser("user_admin", workspace, "admin");
  const member = await addUser("user_member", workspace, "member");
  const outsider = await addUser("user_outsider", otherWorkspace, "member");

  function requestUpload(name: string, body: BodyInit, orgId = workspace, client = owner, uploadId?: string) {
    return client.fetch("/files/upload", {
      method: "POST",
      headers: { "x-workspace-id": orgId, "x-file-name": encodeURIComponent(name), ...(uploadId && { "x-upload-id": uploadId }) },
      body,
    });
  }

  async function addFile(name: string, body: BodyInit = pdf, orgId = workspace) {
    const response = await requestUpload(name, body, orgId);
    expect(response.status).toBe(201);
    const { id } = await response.json() as { id: Id<"files"> };
    return id;
  }

  return { backend, owner, admin, member, outsider, addFile, requestUpload };
}

describe("files", () => {
  it("uploads supported formats and lists their metadata without a public storage URL", async () => {
    const { admin, addFile } = await setup();
    const decisions = await addFile("Decisions.pdf");
    const budget = await addFile("Budget.csv", csv);
    const screenshot = await addFile("nn.png", png);

    const files = await admin.query(api.files.getFiles, { orgId: workspace });
    expect(files.map(({ _id, name, types }) => [_id, name, types])).toEqual([
      [screenshot, "nn.png", "image"],
      [budget, "Budget.csv", "csv"],
      [decisions, "Decisions.pdf", "pdf"],
    ]);
    expect(files[0]).toMatchObject({ size: png.size, author: "user_owner", canManage: true });
    expect(files[0]).not.toHaveProperty("url");
    expect(files[0]).not.toHaveProperty("fileId");
  });

  it("returns one file for concurrent and repeated attempts with the same upload ID", async () => {
    const { backend, owner, member, requestUpload } = await setup();
    const uploadId = "e40d440e-00ee-4d9d-98c4-59ec11856ecb";
    const upload = () => requestUpload("Budget.csv", csv, workspace, owner, uploadId);
    const responses = await Promise.all([upload(), upload()]);
    responses.push(await upload());
    expect(responses.map((response) => response.status)).toEqual([201, 201, 201]);
    const [original, ...retries] = await Promise.all(responses.map((response) => response.json()));
    expect(retries).toEqual([original, original]);
    expect(await owner.query(api.files.getFiles, { orgId: workspace })).toHaveLength(1);
    expect(await backend.run((ctx) => ctx.db.system.query("_storage").collect())).toHaveLength(1);

    const separate = await requestUpload("Budget.csv", csv, workspace, member, uploadId);
    expect(await separate.json()).not.toEqual(original);
    const intentional = await requestUpload("Budget.csv", csv, workspace, owner, "cb83dac2-3815-4caa-941e-f84e146bd92f");
    expect(await intentional.json()).not.toEqual(original);
    expect(await owner.query(api.files.getFiles, { orgId: workspace })).toHaveLength(3);
  });

  it("combines a case-insensitive partial name with a type filter", async () => {
    const { owner, addFile } = await setup();
    await addFile("Q4 Budget.csv", csv);
    await addFile("Q4 Report.pdf");
    await addFile("Q3 Report.pdf");

    const files = await owner.query(api.files.getFiles, { orgId: workspace, query: " q4 ", type: "pdf" });
    expect(files.map(({ name }) => name)).toEqual(["Q4 Report.pdf"]);
    expect(await owner.query(api.files.getFiles, { orgId: workspace, query: "forecast" })).toEqual([]);
  });

  it("keeps favorites per person and restores a favorite with its file", async () => {
    const { owner, member, addFile } = await setup();
    const fileId = await addFile("Q4 Report.pdf");
    const favorites = { orgId: workspace, favourites: true };

    await owner.mutation(api.files.toggleFavourites, { fileId });
    expect(await owner.query(api.files.getFiles, favorites)).toMatchObject([{ _id: fileId, isFavourited: true }]);
    expect(await member.query(api.files.getFiles, favorites)).toEqual([]);

    await owner.mutation(api.files.deleteFile, { fileId });
    expect(await owner.query(api.files.getFiles, favorites)).toEqual([]);
    await owner.mutation(api.files.restoreFile, { fileId });
    expect(await owner.query(api.files.getFiles, favorites)).toMatchObject([{ _id: fileId, isFavourited: true }]);
    await owner.mutation(api.files.toggleFavourites, { fileId });
    expect(await owner.query(api.files.getFiles, favorites)).toEqual([]);
  });

  it("shows an owner's trash and an admin's restore to both workspace users", async () => {
    const { owner, admin, addFile } = await setup();
    const fileId = await addFile("Notes.pdf");
    const active = { orgId: workspace };
    const trash = { ...active, deletedOnly: true };

    await owner.mutation(api.files.deleteFile, { fileId });
    expect(await admin.query(api.files.getFiles, active)).toEqual([]);
    expect(await admin.query(api.files.getFiles, trash)).toMatchObject([
      { _id: fileId, shouldDelete: true, deletedAt: expect.any(Number) },
    ]);

    await admin.mutation(api.files.restoreFile, { fileId });
    expect(await owner.query(api.files.getFiles, trash)).toEqual([]);
    expect(await owner.query(api.files.getFiles, active)).toMatchObject([{ _id: fileId, shouldDelete: false }]);
  });
});

describe("trash retention", () => {
  it("keeps new trash recoverable during cleanup and preserves its original deletion date on retries", async () => {
    const { backend, owner, addFile } = await setup();
    const fileId = await addFile("Review copy.pdf");
    const trash = { orgId: workspace, deletedOnly: true };
    await owner.mutation(api.files.deleteFile, { fileId });
    const original = await owner.query(api.files.getFiles, trash);

    await owner.mutation(api.files.deleteFile, { fileId });
    await backend.mutation(internal.files.deleteAllFile);

    expect(await owner.query(api.files.getFiles, trash)).toEqual(original);
    expect(original[0]).toMatchObject({ _id: fileId, deletedAt: expect.any(Number) });
  });

  it("purges expired files and their favorites while preserving active files", async () => {
    const { backend, owner, addFile } = await setup();
    const discarded = await addFile("Old invoice.pdf");
    const active = await addFile("Current invoice.pdf");
    await owner.mutation(api.files.toggleFavourites, { fileId: discarded });
    await owner.mutation(api.files.deleteFile, { fileId: discarded });
    const storageId = await backend.run(async (ctx) => {
      await ctx.db.patch(discarded, { deletedAt: Date.now() - TRASH_RETENTION_MS - 60_000 });
      return (await ctx.db.get(discarded))!.fileId;
    });

    await backend.mutation(internal.files.deleteAllFile);

    const activeFiles = await owner.query(api.files.getFiles, { orgId: workspace });
    expect(activeFiles).toMatchObject([{ _id: active }]);
    const remaining = await backend.run(async (ctx) => ({
      file: await ctx.db.get(discarded),
      blob: await ctx.storage.getUrl(storageId),
      favorites: await ctx.db.query("favourites").collect(),
    }));
    expect(remaining).toEqual({ file: null, blob: null, favorites: [] });
  });

  it("gives legacy Trash items a recovery window when they lack a deletion timestamp", async () => {
    const { backend, owner, addFile } = await setup();
    const fileId = await addFile("Legacy notes.pdf");
    await backend.run((ctx) => ctx.db.patch(fileId, { shouldDelete: true }));

    await backend.mutation(internal.files.deleteAllFile);

    const [file] = await owner.query(api.files.getFiles, { orgId: workspace, deletedOnly: true });
    expect(file).toMatchObject({ _id: fileId, deletedAt: expect.any(Number) });
    expect(file.deletedAt).toBeGreaterThan(Date.now() - 60_000);
  });

  it("preserves the blob if an active legacy file still refers to it", async () => {
    const { backend, owner, addFile } = await setup();
    const discarded = await addFile("Old link.pdf");
    const active = await backend.run(async (ctx) => {
      const file = (await ctx.db.get(discarded))!;
      await ctx.db.patch(discarded, { shouldDelete: true, deletedAt: Date.now() - TRASH_RETENTION_MS - 60_000 });
      return ctx.db.insert("files", {
        fileId: file.fileId, userId: file.userId, name: "Other link.pdf", orgId: workspace, types: "pdf",
      });
    });

    await backend.mutation(internal.files.deleteAllFile);

    expect((await owner.fetch(`/files/content?id=${active}`)).status).toBe(200);
  });
});

describe("workspace access", () => {
  it("keeps a teammate's file out of a regular member's trash and restore controls", async () => {
    const { owner, member, addFile } = await setup();
    const fileId = await addFile("Team report.pdf");

    expect(await member.query(api.files.getFiles, { orgId: workspace })).toMatchObject([{ _id: fileId, canManage: false }]);
    await expect(member.mutation(api.files.deleteFile, { fileId })).rejects.toThrow(/access/i);

    await owner.mutation(api.files.deleteFile, { fileId });
    await expect(member.mutation(api.files.restoreFile, { fileId })).rejects.toThrow(/access/i);
  });

  it("blocks signed-out uploads, listings and downloads", async () => {
    const { backend, addFile } = await setup();
    const id = await addFile("Private report.pdf");

    expect(await backend.query(api.files.getFiles, { orgId: workspace })).toEqual([]);
    expect((await backend.fetch("/files/upload", { method: "POST" })).status).toBe(401);
    expect((await backend.fetch(`/files/content?id=${id}`)).status).toBe(401);
  });

  it("keeps another workspace out of upload, listing, and download flows", async () => {
    const { outsider, addFile, requestUpload } = await setup();
    const fileId = await addFile("Design report.pdf");

    expect(await outsider.query(api.files.getFiles, { orgId: workspace })).toEqual([]);
    expect((await requestUpload("Foreign task.csv", csv, workspace, outsider)).status).toBe(403);
    expect((await outsider.fetch(`/files/content?id=${fileId}`)).status).toBe(404);
    await expect(outsider.mutation(api.files.toggleFavourites, { fileId })).rejects.toThrow(/access/i);
  });

  it("keeps personal files private from a teammate", async () => {
    const { owner, member, addFile } = await setup();
    const id = await addFile("Private note.pdf", pdf, "user_owner");
    expect(await owner.query(api.files.getFiles, { orgId: "user_owner" })).toMatchObject([{ _id: id }]);
    expect(await member.query(api.files.getFiles, { orgId: "user_owner" })).toEqual([]);
  });

  it("checks access and trash state whenever document bytes are requested", async () => {
    const { owner, member, addFile } = await setup();
    const fileId = await addFile("Résumé.csv", csv);
    const path = `/files/content?id=${fileId}&download=1`;

    const result = await member.fetch(path);
    expect(result.status).toBe(200);
    expect(await result.text()).toBe(csv);
    expect(result.headers.get("content-type")).toBe("text/csv");
    expect(result.headers.get("content-disposition")).toBe("attachment; filename*=UTF-8''R%C3%A9sum%C3%A9.csv");
    expect(result.headers.get("cache-control")).toBe("private, no-store");

    await owner.mutation(api.files.deleteFile, { fileId });
    expect((await member.fetch(path)).status).toBe(404);
    await owner.mutation(api.files.restoreFile, { fileId });
    expect((await member.fetch(path)).status).toBe(200);
  });
});

describe("upload validation", () => {
  it("keeps automatically shortened Unicode file names safe to encode for upload", () => {
    const prefix = "a".repeat(115);
    const clipped = defaultUploadName(prefix + "🧪-experiment.pdf");
    expect(clipped).toBe(prefix + ".pdf");
    expect(() => encodeURIComponent(clipped)).not.toThrow();
    expect(defaultUploadName("a".repeat(114) + "🧪-experiment.pdf")).toBe("a".repeat(114) + "🧪.pdf");
    expect(defaultUploadName("架構設計-🧪.pdf")).toBe("架構設計-🧪.pdf");
  });

  it("rejects a file whose extension and content do not agree", async () => {
    const { owner, requestUpload } = await setup();
    expect((await requestUpload("Invalid.pdf", csv)).status).toBe(415);
    expect((await requestUpload("Invalid.csv", png)).status).toBe(415);
    expect((await requestUpload("Script.html", "<p>text</p>")).status).toBe(400);
    expect(await owner.query(api.files.getFiles, { orgId: workspace })).toEqual([]);
  });

  it("enforces the size limit against the uploaded bytes", async () => {
    const { requestUpload } = await setup();
    const huge = new Blob([new Uint8Array(MAX_UPLOAD_BYTES + 1)]);
    expect((await requestUpload("Huge.csv", huge)).status).toBe(413);
  });
});

describe("legacy download links", () => {
  it("rotates shared storage once, invalidates the old URL, and preserves both files", async () => {
    const { backend, owner } = await setup();
    const currentUser = await owner.query(api.users.getMe);
    const { previous, first, second } = await backend.run(async (ctx) => {
      const previous = await ctx.storage.store(new Blob([csv], { type: "text/csv" }));
      const shared = {
        fileId: previous, userId: currentUser!._id, orgId: workspace, types: "csv" as const,
      };
      const first = await ctx.db.insert("files", { ...shared, name: "First" });
      const second = await ctx.db.insert("files", { ...shared, name: "Second" });
      return { previous, first, second };
    });
    const pending = await backend.query(internal.files.listLegacyFiles, {
      paginationOpts: { cursor: null, numItems: 10 },
    });
    expect(pending.ids).toEqual([first, second]);

    expect(await backend.action(internal.files.rotateLegacyStorage, { fileId: first })).toBe("rotated");
    expect(await backend.action(internal.files.rotateLegacyStorage, { fileId: second })).toBe("already-private");
    expect(await backend.run((ctx) => ctx.storage.getUrl(previous))).toBeNull();

    for (const id of [first, second]) {
      const download = await owner.fetch(`/files/content?id=${id}`);
      expect(download.status).toBe(200);
      expect(await download.text()).toBe(csv);
    }
  });
});

describe("first personal workspace visit", () => {
  it("accepts a verified identity before its profile webhook and grants no team access", async () => {
    const backend = convexTest(schema, modules);
    const subject = "user_new";
    const user = backend.withIdentity({ issuer, subject, name: "New member" });

    expect(await user.query(api.files.hasWorkspaceAccess, { orgId: subject })).toBe(true);
    expect(await user.query(api.files.getFiles, { orgId: subject })).toEqual([]);
    expect(await user.query(api.files.hasWorkspaceAccess, { orgId: workspace })).toBe(false);
    expect(await user.query(api.files.browseWorkspace, { orgId: subject })).toEqual([]);
    expect(await user.query(api.files.browseWorkspace, { orgId: workspace })).toBeNull();
    expect(await backend.query(api.files.browseWorkspace, { orgId: subject })).toBeNull();

    const response = await user.fetch("/files/upload", {
      method: "POST",
      headers: { "x-workspace-id": subject, "x-file-name": "First.csv" },
      body: csv,
    });
    expect(response.status).toBe(201);
    expect(await user.query(api.files.browseWorkspace, { orgId: subject })).toMatchObject([
      { name: "First.csv", author: "New member", canManage: true },
    ]);
  });
});
