import "server-only";

import type { Metadata } from "next";
import { getGrowthSiteConfig } from "@/lib/request-site-config";
import { growthOpenGraph, localePath, UI, type GrowthLocale } from "./locale";

const DESCRIPTION: Record<GrowthLocale, string> = {
  zh: "以食品安全、營養科學與飲食標示為核心的知識整理站：主題中心、實體頁與可追溯的來源。",
  en: "A reference site on Taiwanese food safety, nutrition and food labelling: topic hubs, a glossary of terms and traceable sources.",
};

const TITLE_TEMPLATE: Record<GrowthLocale, string> = {
  zh: "%s｜潤讀知識站",
  // The short brand (as on soweread.com/en/) keeps titles under ~60 characters.
  en: "%s | So We Read",
};

/** Site-wide metadata of one language's root layout. Pages override what they need. */
export async function growthRootMetadata(locale: GrowthLocale): Promise<Metadata> {
  const config = await getGrowthSiteConfig();
  const homeUrl = `${config.canonicalBaseUrl}${locale === "zh" ? "" : localePath(locale, "/")}`;
  const verification = process.env.GROWTH_SITE_VERIFICATION?.trim();

  return {
    // The growth site is its own publication with its own domain. It must
    // self-canonicalise, otherwise it can never rank for its own pages.
    metadataBase: new URL(config.canonicalBaseUrl),
    title: { default: UI[locale].siteName, template: TITLE_TEMPLATE[locale] },
    description: DESCRIPTION[locale],
    robots: config.metaRobots,
    ...(verification ? { verification: { google: verification } } : {}),
    alternates: { canonical: homeUrl },
    openGraph: growthOpenGraph(locale, {
      url: homeUrl,
      title: UI[locale].siteName,
      description: DESCRIPTION[locale],
    }),
  };
}
