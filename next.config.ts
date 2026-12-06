import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

// Public host of the R2 uploads bucket (custom domain or r2.dev), e.g.
// https://images.soweread.com. Must be set at build time for next/image.
const uploadsHost = (() => {
  try {
    return process.env.UPLOADS_PUBLIC_URL ? new URL(process.env.UPLOADS_PUBLIC_URL).hostname : null;
  } catch {
    return null;
  }
})();

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      // The Vercel Blob host was dropped on 2026-12-06: a scan of every text and
      // jsonb column in the growth database found no Blob URLs to keep serving.
      ...(uploadsHost ? [{ protocol: "https" as const, hostname: uploadsHost }] : []),
    ],
  },
};

export default nextConfig;

// Lets `next dev` read Cloudflare bindings (R2, D1) via getCloudflareContext().
initOpenNextCloudflareForDev();
