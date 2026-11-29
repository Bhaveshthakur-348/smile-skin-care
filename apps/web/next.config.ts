import type { NextConfig } from "next";

/**
 * Static export: `next build` writes plain HTML/CSS/JS to `out/`, served by
 * Cloudflare Pages straight from the CDN. No server to wait for, no cold
 * starts; live data comes from the Worker API at /api/*.
 */
const nextConfig: NextConfig = {
  output: "export",
  // Pages serves /book/index.html for /book/ cleanly, avoiding redirect hops.
  trailingSlash: true,
  // The shared package ships TypeScript source; let Next compile it.
  transpilePackages: ["@smile/shared"],
  // No image server in a static export. Our images are already small/optimised.
  images: { unoptimized: true },
  poweredByHeader: false,
  reactStrictMode: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
