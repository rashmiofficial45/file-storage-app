import { ConvexError, v } from "convex/values";
import { internalMutation, query, type QueryCtx } from "./_generated/server";
import { roles } from "./schema";

function findUser(ctx: QueryCtx, tokenIdentifier: string) {
  return ctx.db.query("users").withIndex("by_tokenIdentifier", (q) =>
    q.eq("tokenIdentifier", tokenIdentifier)).first();
}

export const syncUser = internalMutation({
  args: { tokenIdentifier: v.string(), name: v.string(), image: v.string() },
  async handler(ctx, { tokenIdentifier, name, image }) {
    const user = await findUser(ctx, tokenIdentifier);
    if (user) {
      await ctx.db.patch(user._id, { name, image });
    } else {
      await ctx.db.insert("users", { tokenIdentifier, name, image, orgIds: [] });
    }
  },
});

export const disableUser = internalMutation({
  args: { tokenIdentifier: v.string() },
  async handler(ctx, { tokenIdentifier }) {
    const user = await findUser(ctx, tokenIdentifier);
    if (user) {
      await ctx.db.patch(user._id, { disabled: true, orgIds: [] });
    } else {
      await ctx.db.insert("users", { tokenIdentifier, disabled: true, orgIds: [] });
    }
  },
});

export const syncMembership = internalMutation({
  args: {
    tokenIdentifier: v.string(),
    orgId: v.string(),
    role: v.optional(roles),
    timestamp: v.number(),
  },
  async handler(ctx, { tokenIdentifier, orgId, role, timestamp }) {
    const previous = await ctx.db.query("membershipEvents")
      .withIndex("by_user_org", (q) => q.eq("tokenIdentifier", tokenIdentifier).eq("orgId", orgId))
      .unique();
    if (previous && (previous.timestamp > timestamp || (
      previous.timestamp === timestamp && (previous.removed || role)
    ))) return;

    const user = await findUser(ctx, tokenIdentifier);
    if (!user && role) throw new ConvexError("User profile is still syncing");

    const removed = !role;
    if (previous) {
      await ctx.db.patch(previous._id, { timestamp, removed });
    } else {
      await ctx.db.insert("membershipEvents", { tokenIdentifier, orgId, timestamp, removed });
    }
    if (user && !user.disabled) {
      const orgIds = user.orgIds.filter((membership) => membership.orgId !== orgId);
      if (role) orgIds.push({ orgId, role });
      await ctx.db.patch(user._id, { orgIds });
    }
  },
});

export const getMe = query({
  args: {},
  async handler(ctx) {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await findUser(ctx, identity.tokenIdentifier);
    return user && !user.disabled ? { _id: user._id, name: user.name, orgIds: user.orgIds } : null;
  },
});
