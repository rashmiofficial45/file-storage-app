/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  async redirects() {
    return [{
      source: "/:path*",
      has: [{ type: "host", value: "file-storage-app-nine\\.vercel\\.app" }],
      destination: "https://files.rashmiranjanparija.in/:path*",
      permanent: true,
    }];
  },
};

export default nextConfig;
