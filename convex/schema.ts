import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const fileTypes = v.union(
  v.literal("image"),
  v.literal("csv"),
  v.literal("pdf")
);
export const roles = v.union(v.literal("admin"), v.literal("member"));
export default defineSchema({
  files: defineTable({
    name: v.string(),
    types: fileTypes,
    orgId: v.string(),
    fileId: v.id("_storage"),
    userId: v.id("users"),
    uploadId: v.optional(v.string()),
    shouldDelete: v.optional(v.boolean()),
    deletedAt: v.optional(v.number()),
    size: v.optional(v.number()),
    mime: v.optional(v.string()),
    extension: v.optional(v.string()),
    privateStorage: v.optional(v.boolean()),
  })
    .index("by_org", ["orgId"])
    .index("by_user_workspace_upload", ["userId", "orgId", "uploadId"])
    .index("by_shouldDelete_deletedAt", ["shouldDelete", "deletedAt"])
    .index("by_storage", ["fileId"])
    .index("by_privateStorage", ["privateStorage"]),

  favourites: defineTable({
    fileId: v.id("files"),
    orgId: v.string(),
    userId: v.id("users"),
  })
    .index("by_userId_orgId_fileId", ["userId", "orgId", "fileId"])
    .index("by_file", ["fileId"]),

  membershipEvents: defineTable({
    tokenIdentifier: v.string(),
    orgId: v.string(),
    timestamp: v.number(),
    removed: v.boolean(),
  }).index("by_user_org", ["tokenIdentifier", "orgId"]),

  users: defineTable({
    tokenIdentifier: v.string(),
    orgIds: v.array(
      v.object({
        orgId: v.string(),
        role: roles,
      })
    ),
    name: v.optional(v.string()),
    disabled: v.optional(v.boolean()),
    image: v.optional(v.string()),
  }).index("by_tokenIdentifier", ["tokenIdentifier"]),
});
