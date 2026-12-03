# FileStore

FileStore gives personal and team workspaces a searchable library for PDF, CSV, PNG, and JPEG files. It supports favorites, live workspace updates, private downloads, and 30-day Trash recovery.

## Local setup

Use Node.js 22.x (22.13 or newer). Install the packages with `npm ci`, then set the Next.js values from [.env.example](.env.example) in `.env.local`.

1. Configure the Clerk `convex` JWT template. Its issuer should match the Clerk hostname on the Convex deployment.
2. Set `CLERK_HOSTNAME` (without `https://`) and `CLERK_WEBHOOK_SECRET` on the Convex deployment. Local shell environment and Vercel variables are separate from Convex environment variables.
3. Point the Clerk webhook at `https://<deployment>.convex.site/clerk`. Subscribe to `user.created`, `user.updated`, `user.deleted`, and the `organizationMembership.created`, `organizationMembership.updated`, and `organizationMembership.deleted` events.
4. Run `npx convex dev` against a development deployment and start the web app with `npm run dev`. For a custom or local Convex host, set `NEXT_PUBLIC_CONVEX_SITE_URL` to its HTTP Actions URL.

### Isolated local backend

In a fresh checkout with no Convex deployment or deploy key selected, start Convex with:

```bash
CONVEX_AGENT_MODE=anonymous npx convex dev
```

Confirm the CLI reports a loopback deployment and writes its two URLs to `.env.local`. In another terminal, set `CLERK_HOSTNAME` on that deployment to the frontend API hostname shown for the Clerk development instance. The hostname is separate from the `convex` JWT template name. Once Convex reports its functions are ready, run `npm run dev` and keep both servers running.

The local database starts empty. A verified Clerk user can open their personal workspace and upload immediately. Team workspace access requires membership records synced to that deployment.

## Checks

```bash
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

The backend tests use synthetic accounts and isolated storage. The browser tests use the local production build and check desktop and mobile layouts, the interactive preview, and signed-out access. A local fixture also exercises dashboard interactions with synthetic users and file data. To use installed Chrome, set `PLAYWRIGHT_CHANNEL=chrome`.

## File access and retention

Workspace membership controls listing, uploads, and access to file bytes. File owners and workspace admins can move files to Trash or restore them. The server validates file type and size before storing a new upload. These format checks are distinct from malware detection.

The cleanup job deletes files after 30 days in Trash. Legacy entries without a deletion date receive a fresh recovery window when the cleanup job first processes them.

Deploy the Next.js and Convex changes together. Verify the Clerk deletion webhook is enabled and reconcile membership records that predate it. Downloads from the new app check access on every request. Storage URLs already issued by older builds stay valid until their storage IDs are changed. To revoke those URLs on an existing deployment, page through `files:listLegacyFiles` and invoke the internal action `files:rotateLegacyStorage` with each returned `fileId`. It copies the blob, updates all file records referring to it, then removes the old blob. Review any `unavailable` result before proceeding with that item.
