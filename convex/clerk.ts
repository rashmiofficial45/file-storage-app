"use node";

import { v } from "convex/values";
import { Webhook } from "svix";
import { internalAction } from "./_generated/server";

type ClerkEvent = {
  timestamp?: number;
} & (
  | {
      type: "user.created" | "user.updated";
      data: { id: string; first_name: string | null; last_name: string | null; image_url: string };
    }
  | {
      type: "organizationMembership.created" | "organizationMembership.updated" | "organizationMembership.deleted";
      data: { public_user_data: { user_id: string }; organization: { id: string }; role: string };
    }
  | { type: "user.deleted"; data: { id: string } }
  | { type: "ignored"; data: unknown }
);

export const fulfill = internalAction({
  args: {
    payload: v.string(),
    headers: v.object({
      id: v.string(),
      timestamp: v.string(),
      signature: v.string(),
    }),
  },
  async handler(_ctx, args) {
    const verifier = new Webhook(process.env.CLERK_WEBHOOK_SECRET ?? "");
    verifier.verify(args.payload, {
      "svix-id": args.headers.id,
      "svix-timestamp": args.headers.timestamp,
      "svix-signature": args.headers.signature,
    });
    return JSON.parse(args.payload) as ClerkEvent;
  },
});
