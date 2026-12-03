import { paginationOptsValidator } from "convex/server";
import { ConvexError, v, type ObjectType } from "convex/values";
import {
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
  type QueryCtx,
} from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { fileTypes } from "./schema";
import { TRASH_RETENTION_MS } from "./filePolicy";

async function workspaceAccess(ctx: QueryCtx, orgId: string) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;

  const user = await ctx.db.query("users")
    .withIndex("by_tokenIdentifier", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
    .first();
  if (user?.disabled) return null;

  if (orgId === identity.subject) return { identity, user, admin: false };

  const member = user?.orgIds.find((membership) => membership.orgId === orgId);
  if (member) return { identity, user, admin: member.role === "admin" };
  return null;
}

async function fileAccess(ctx: QueryCtx, fileId: Id<"files">) {
  const file = await ctx.db.get(fileId);
  if (!file) return null;
  const access = await workspaceAccess(ctx, file.orgId);
  if (!access?.user) return null;

  return {
    file,
    user: access.user,
    canManage: access.admin || access.user._id === file.userId,
  };
}

export const hasWorkspaceAccess = query({
  args: { orgId: v.string() },
  handler: async (ctx, { orgId }) => Boolean(await workspaceAccess(ctx, orgId)),
});

export const createFile = internalMutation({
  args: {
    name: v.string(),
    orgId: v.string(),
    fileId: v.id("_storage"),
    types: fileTypes,
    size: v.number(),
    mime: v.string(),
    extension: v.string(),
    uploadId: v.optional(v.string()),
  },
  async handler(ctx, args) {
    const access = await workspaceAccess(ctx, args.orgId);
    if (!access) throw new ConvexError("You do not have access to this workspace");

    // Only a personal workspace can be accessed before the Clerk profile webhook arrives.
    const userId = access.user?._id ?? await ctx.db.insert("users", {
      tokenIdentifier: access.identity.tokenIdentifier,
      name: access.identity.name,
      image: access.identity.pictureUrl,
      orgIds: [],
    });
    if (args.uploadId) {
      const existing = await ctx.db.query("files")
        .withIndex("by_user_workspace_upload", (q) =>
          q.eq("userId", userId).eq("orgId", args.orgId).eq("uploadId", args.uploadId))
        .unique();
      if (existing) {
        // Storage is written before the mutation, so a concurrent retry has its own blob.
        if (existing.fileId !== args.fileId) await ctx.storage.delete(args.fileId);
        return existing._id;
      }
    }
    return ctx.db.insert("files", { ...args, userId, privateStorage: true });
  },
});

export const discardUnreferencedUpload = internalMutation({
  args: { storageId: v.id("_storage") },
  async handler(ctx, { storageId }) {
    const file = await ctx.db.query("files")
      .withIndex("by_storage", (q) => q.eq("fileId", storageId))
      .first();
    if (!file && await ctx.db.system.get(storageId)) {
      await ctx.storage.delete(storageId);
    }
  },
});

export const getFileForDownload = internalQuery({
  args: { fileId: v.string() },
  async handler(ctx, { fileId }) {
    const id = ctx.db.normalizeId("files", fileId);
    if (!id) return null;
    const access = await fileAccess(ctx, id);
    if (!access || access.file.shouldDelete) return null;
    const { file } = access;
    return {
      storageId: file.fileId,
      name: file.name,
      types: file.types,
      mime: file.mime,
      extension: file.extension,
    };
  },
});

const fileListArgs = {
  orgId: v.string(),
  query: v.optional(v.string()),
  favourites: v.optional(v.boolean()),
  deletedOnly: v.optional(v.boolean()),
  type: v.optional(fileTypes),
};

async function listFiles(
  ctx: QueryCtx,
  args: ObjectType<typeof fileListArgs>,
  access: NonNullable<Awaited<ReturnType<typeof workspaceAccess>>>,
) {
  if (!access.user) return [];
  const { _id: userId } = access.user;

  const [files, favorites] = await Promise.all([
    ctx.db.query("files")
      .withIndex("by_org", (q) => q.eq("orgId", args.orgId))
      .order("desc")
      .collect(),
    ctx.db.query("favourites")
      .withIndex("by_userId_orgId_fileId", (q) =>
        q.eq("userId", userId).eq("orgId", args.orgId))
      .collect(),
  ]);
  const starred = new Set(favorites.map(({ fileId }) => fileId));
  const search = args.query?.trim().toLowerCase();
  const matches = files.filter((file) =>
    Boolean(file.shouldDelete) === Boolean(args.deletedOnly) &&
    (!search || file.name.toLowerCase().includes(search)) &&
    (!args.type || file.types === args.type) &&
    (!args.favourites || starred.has(file._id))
  );
  const authorIds = new Set(matches.map((file) => file.userId));
  const authors = new Map(await Promise.all(Array.from(authorIds, async (id) =>
    [id, (id === userId ? access.user : await ctx.db.get(id))?.name || "Unknown user"] as const
  )));

  return matches.map((file) => ({
    _id: file._id,
    _creationTime: file._creationTime,
    name: file.name,
    types: file.types,
    size: file.size,
    author: authors.get(file.userId) ?? "Unknown user",
    isFavourited: starred.has(file._id),
    shouldDelete: Boolean(file.shouldDelete),
    deletedAt: file.deletedAt,
    canManage: access.admin || userId === file.userId,
  }));
}

export const getFiles = query({
  args: fileListArgs,
  async handler(ctx, args) {
    const access = await workspaceAccess(ctx, args.orgId);
    return access ? listFiles(ctx, args, access) : [];
  },
});

export const browseWorkspace = query({
  args: fileListArgs,
  async handler(ctx, args) {
    const access = await workspaceAccess(ctx, args.orgId);
    return access ? listFiles(ctx, args, access) : null;
  },
});

export const deleteFile = mutation({
  args: { fileId: v.id("files") },
  async handler(ctx, { fileId }) {
    const access = await fileAccess(ctx, fileId);
    if (!access?.canManage) throw new ConvexError("You do not have access to move this file to trash");
    if (access.file.shouldDelete) return;

    await ctx.db.patch(fileId, { shouldDelete: true, deletedAt: Date.now() });
  },
});

export const restoreFile = mutation({
  args: { fileId: v.id("files") },
  async handler(ctx, { fileId }) {
    const access = await fileAccess(ctx, fileId);
    if (!access?.canManage) throw new ConvexError("You do not have access to restore this file");
    if (!access.file.shouldDelete) return;

    await ctx.db.patch(fileId, { shouldDelete: false, deletedAt: undefined });
  },
});

export const deleteAllFile = internalMutation({
  args: {},
  async handler(ctx) {
    const now = Date.now();
    const retired = await ctx.db.query("files")
      .withIndex("by_shouldDelete_deletedAt", (q) =>
        q.eq("shouldDelete", true).gt("deletedAt", undefined).lte("deletedAt", now - TRASH_RETENTION_MS))
      .take(25);

    for (const file of retired) {
      const favorites = await ctx.db.query("favourites")
        .withIndex("by_file", (q) => q.eq("fileId", file._id))
        .collect();
      for (const favorite of favorites) await ctx.db.delete(favorite._id);

      // Older uploads could share a storage ID across file records.
      const references = await ctx.db.query("files")
        .withIndex("by_storage", (q) => q.eq("fileId", file.fileId))
        .take(2);
      if (references.length === 1) {
        const blob = await ctx.db.system.get(file.fileId);
        if (blob) await ctx.storage.delete(file.fileId);
      }
      await ctx.db.delete(file._id);
    }

    const legacyTrash = await ctx.db.query("files")
      .withIndex("by_shouldDelete_deletedAt", (q) =>
        q.eq("shouldDelete", true).eq("deletedAt", undefined))
      .take(100);
    for (const file of legacyTrash) {
      await ctx.db.patch(file._id, { deletedAt: now });
    }
  },
});

export const toggleFavourites = mutation({
  args: { fileId: v.id("files") },
  async handler(ctx, { fileId }) {
    const access = await fileAccess(ctx, fileId);
    if (!access || access.file.shouldDelete) {
      throw new ConvexError("You do not have access to favorite this file");
    }
    const { user, file } = access;
    const favorites = await ctx.db.query("favourites")
      .withIndex("by_userId_orgId_fileId", (q) =>
        q.eq("userId", user._id).eq("orgId", file.orgId).eq("fileId", file._id))
      .collect();
    if (favorites.length) {
      for (const favorite of favorites) await ctx.db.delete(favorite._id);
      return;
    }
    await ctx.db.insert("favourites", { userId: user._id, orgId: file.orgId, fileId: file._id });
  },
});

// Use the internal functions below to invalidate URLs generated before authenticated delivery.
export const listLegacyFiles = internalQuery({
  args: { paginationOpts: paginationOptsValidator },
  async handler(ctx, { paginationOpts }) {
    const result = await ctx.db.query("files")
      .withIndex("by_privateStorage", (q) => q.eq("privateStorage", undefined))
      .paginate(paginationOpts);
    return { ids: result.page.map(({ _id }) => _id), continueCursor: result.continueCursor, isDone: result.isDone };
  },
});

export const legacyStorage = internalQuery({
  args: { fileId: v.id("files") },
  async handler(ctx, { fileId }) {
    const file = await ctx.db.get(fileId);
    return file && !file.privateStorage ? file.fileId : null;
  },
});

export const replaceLegacyStorage = internalMutation({
  args: { previous: v.id("_storage"), next: v.id("_storage"), size: v.number() },
  async handler(ctx, { previous, next, size }) {
    const references = await ctx.db.query("files")
      .withIndex("by_storage", (q) => q.eq("fileId", previous))
      .collect();
    if (!references.length || references.some((file) => file.privateStorage)) return false;

    for (const file of references) {
      await ctx.db.patch(file._id, { fileId: next, privateStorage: true, size });
    }
    await ctx.storage.delete(previous);
    return true;
  },
});

export const rotateLegacyStorage = internalAction({
  args: { fileId: v.id("files") },
  async handler(ctx, { fileId }): Promise<"rotated" | "already-private" | "unavailable"> {
    const previous: Id<"_storage"> | null = await ctx.runQuery(internal.files.legacyStorage, { fileId });
    if (!previous) return "already-private";
    const blob = await ctx.storage.get(previous);
    if (!blob) return "unavailable";

    const next = await ctx.storage.store(blob);
    const changed: boolean = await ctx.runMutation(internal.files.replaceLegacyStorage, {
      previous, next, size: blob.size,
    }).catch(async (error: unknown) => {
      await ctx.runMutation(internal.files.discardUnreferencedUpload, { storageId: next });
      throw error;
    });
    if (!changed) await ctx.runMutation(internal.files.discardUnreferencedUpload, { storageId: next });
    return changed ? "rotated" : "already-private";
  },
});
