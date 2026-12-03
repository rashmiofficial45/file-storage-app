/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { Webhook } from "svix";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { api } from "../../convex/_generated/api";
import schema from "../../convex/schema";

const modules = import.meta.glob("../../convex/**/*.ts");
const hostname = "clerk.example.test";
const secret = Buffer.from("test-only webhook signing secret").toString("base64");
const webhook = new Webhook(secret);
const subject = "user_qa";
const userCreated = {
  type: "user.created",
  data: { id: subject, first_name: "File", last_name: "Tester", image_url: "" },
};

function signedEvent(event: object, eventId: string, signingKey = webhook) {
  const body = JSON.stringify(event);
  const timestamp = new Date();
  return {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "svix-id": eventId,
      "svix-timestamp": String(Math.floor(timestamp.getTime() / 1000)),
      "svix-signature": signingKey.sign(eventId, timestamp, body),
    },
    body,
  };
}

beforeAll(() => {
  vi.stubEnv("CLERK_HOSTNAME", hostname);
  vi.stubEnv("CLERK_WEBHOOK_SECRET", secret);
});

afterAll(() => vi.unstubAllEnvs());

describe("Clerk webhook", () => {
  it("syncs a verified user and organization role updates", async () => {
    const backend = convexTest(schema, modules);
    const user = backend.withIdentity({ issuer: `https://${hostname}`, subject });
    const orgId = "org_qa";
    const membership = {
      public_user_data: { user_id: subject },
      organization: { id: orgId },
    };

    const created = await backend.fetch("/clerk", signedEvent(userCreated, "evt_user"));
    expect(created.status).toBe(200);
    expect(await user.query(api.users.getMe)).toMatchObject({
      name: "File Tester",
      orgIds: [],
    });

    const joined = await backend.fetch("/clerk", signedEvent({
      type: "organizationMembership.created",
      timestamp: 100,
      data: { ...membership, role: "org:member" },
    }, "evt_join"));
    expect(joined.status).toBe(200);
    expect(await user.query(api.users.getMe)).toMatchObject({
      orgIds: [{ orgId, role: "member" }],
    });

    const promoted = await backend.fetch("/clerk", signedEvent({
      type: "organizationMembership.updated",
      timestamp: 200,
      data: { ...membership, role: "org:admin" },
    }, "evt_promote"));
    expect(promoted.status).toBe(200);
    expect(await user.query(api.users.getMe)).toMatchObject({
      orgIds: [{ orgId, role: "admin" }],
    });
  });

  it("removes access when a verified membership is deleted", async () => {
    const backend = convexTest(schema, modules);
    const user = backend.withIdentity({ issuer: `https://${hostname}`, subject });
    const membership = {
      public_user_data: { user_id: subject },
      organization: { id: "org_qa" },
      role: "org:member",
    };

    await backend.fetch("/clerk", signedEvent(userCreated, "evt_user"));
    await backend.fetch("/clerk", signedEvent({
      type: "organizationMembership.created",
      timestamp: 100,
      data: membership,
    }, "evt_join"));
    const removed = await backend.fetch("/clerk", signedEvent({
      type: "organizationMembership.deleted",
      timestamp: 200,
      data: membership,
    }, "evt_remove"));

    expect(removed.status).toBe(200);
    await backend.fetch("/clerk", signedEvent({
      type: "organizationMembership.created",
      timestamp: 100,
      data: membership,
    }, "evt_stale_retry"));
    expect(await user.query(api.users.getMe)).toMatchObject({ orgIds: [] });
  });

  it("disables an account after a verified user deletion", async () => {
    const backend = convexTest(schema, modules);
    const user = backend.withIdentity({ issuer: `https://${hostname}`, subject });
    await backend.fetch("/clerk", signedEvent(userCreated, "evt_user"));
    expect(await user.query(api.files.hasWorkspaceAccess, { orgId: subject })).toBe(true);

    const removed = await backend.fetch("/clerk", signedEvent({
      type: "user.deleted",
      data: { id: subject },
    }, "evt_user_deleted"));
    expect(removed.status).toBe(200);
    expect(await user.query(api.files.hasWorkspaceAccess, { orgId: subject })).toBe(false);
    expect(await user.query(api.users.getMe)).toBeNull();
  });

  it("rejects an incorrectly signed event without creating a user", async () => {
    const backend = convexTest(schema, modules);
    const wrongKey = new Webhook(Buffer.from("different test key").toString("base64"));

    const result = await backend.fetch("/clerk", signedEvent(userCreated, "evt_invalid", wrongKey));

    expect(result.status).toBe(400);
    expect(await backend.run((ctx) => ctx.db.query("users").collect())).toEqual([]);
  });
});
