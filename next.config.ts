import type { NextConfig } from "next";

// The knowledge site is a static export: `next build` writes every page to
// out/ as plain HTML, and Cloudflare serves those files as Workers static
// assets without running any server code. See docs/cloudflare-deploy.md.
const nextConfig: NextConfig = {
  output: "export",
  reactStrictMode: true,
  // No image optimizer runs behind a static export.
  images: { unoptimized: true },
  experimental: {
    // Two root layouts, app/(zh) and app/en, so the 404 page is its own document
    // (app/global-not-found.tsx); the export writes it to out/404.html.
    globalNotFound: true,
  },
};

export default nextConfig;
