import "server-only";

import { getSiteConfig, type SiteConfig } from "./site-config";

/**
 * Site config for the static knowledge-site build.
 *
 * The site is exported as plain HTML (`output: "export"`), so every page is
 * rendered once, by `next build`, and there is no request to read a host from.
 * The role therefore has to come from the build environment, and it has to be
 * a healthy growth role: this build only knows how to produce the growth site.
 *
 * Anything else stops the build instead of quietly exporting an empty or
 * wrong-role site that would then be deployed as is.
 */
export async function getGrowthSiteConfig(): Promise<SiteConfig> {
  const config = getSiteConfig();

  if (!config.isGrowth || !config.canServeGrowthContent) {
    const issues = config.issues.length ? ` Issues: ${config.issues.join("; ")}` : "";
    throw new Error(
      `The static build serves only the growth knowledge site, but the build environment ` +
        `resolves to role "${config.siteRole}" (canServeGrowthContent=${config.canServeGrowthContent}). ` +
        `Set SITE_ROLE_RESOLUTION=env, SITE_ROLE=growth, NEXT_PUBLIC_SITE_URL and the growth ` +
        `database URL as build variables.${issues}`
    );
  }

  return config;
}
