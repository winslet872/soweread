import type { MetadataRoute } from "next";
import { getGrowthSiteConfig } from "@/lib/request-site-config";

// Written to out/robots.txt at build time.
export const dynamic = "force-static";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const config = await getGrowthSiteConfig();

  // This site's entire purpose is AI answer-engine citation (Growth Plan
  // §GEO), so the default rule already allows every crawler, search and
  // training alike (training crawlers allowed since 2026-12-06, plan §8).
  // The named entries only restate that for the main AI crawlers.
  // The site is static HTML with no admin or API paths left to disallow.
  return {
    rules: [
      { userAgent: "*", allow: "/" },
      { userAgent: "OAI-SearchBot", allow: "/" },
      { userAgent: "PerplexityBot", allow: "/" },
      { userAgent: "ClaudeBot", allow: "/" },
      { userAgent: "Google-Extended", allow: "/" },
      { userAgent: "GPTBot", allow: "/" },
    ],
    sitemap: `${config.canonicalBaseUrl}/sitemap.xml`,
    host: config.canonicalBaseUrl,
  };
}
