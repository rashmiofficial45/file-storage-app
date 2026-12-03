import { fileURLToPath } from "node:url";

const here = (name) => fileURLToPath(new URL(name, import.meta.url));

const config = {
  root: here("./"),
  publicDir: here("../../../public"),
  esbuild: { jsx: "automatic" },
  define: { "process.env.NEXT_PUBLIC_CONVEX_SITE_URL": JSON.stringify("http://127.0.0.1:3218") },
  resolve: {
    alias: {
      "@": here("../../../src"),
      "@clerk/nextjs": here("./clerk.tsx"),
      "convex/react": here("./convex.ts"),
      "next/link": here("./link.tsx"),
      "next/navigation": here("./navigation.ts"),
    },
  },
  server: { fs: { allow: [here("../../../")] } },
  css: { postcss: here("../../../") },
};

export default config;
