export function convexSiteUrl() {
  const site = process.env.NEXT_PUBLIC_CONVEX_SITE_URL;
  if (site) return new URL(site);

  const deployment = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!deployment) throw new Error("The file backend is not configured.");
  const url = new URL(deployment);
  if (url.hostname.endsWith(".convex.cloud")) {
    url.hostname = url.hostname.replace(/\.convex\.cloud$/, ".convex.site");
    return url;
  }
  throw new Error("Set NEXT_PUBLIC_CONVEX_SITE_URL for custom or local Convex deployments.");
}
