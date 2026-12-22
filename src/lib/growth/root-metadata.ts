import "server-only";

import type { Metadata } from "next";
import { getGrowthSiteConfig } from "@/lib/request-site-config";
import { growthOpenGraph, localePath, UI, type GrowthLocale } from "./locale";

const DESCRIPTION: Record<GrowthLocale, string> = {
  zh: "查食品安全、食品標示、農藥殘留與外食營養的名詞定義和台灣法規，每則都附可追溯的來源。讀食安新聞之前，先查清楚定義。",
  en: "A reference site on Taiwanese food safety, nutrition and food labelling: topic hubs, a glossary of terms and traceable sources.",
};

/** 首頁（與沒有自訂標題的頁面）的完整標題。 */
const HOME_TITLE: Record<GrowthLocale, string> = {
  zh: `${UI.zh.siteName}｜食品安全、食品標示與營養名詞查詢`,
  en: UI.en.siteName,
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
    title: { default: HOME_TITLE[locale], template: TITLE_TEMPLATE[locale] },
    description: DESCRIPTION[locale],
    robots: config.metaRobots,
    ...(verification ? { verification: { google: verification } } : {}),
    alternates: { canonical: homeUrl },
    openGraph: growthOpenGraph(locale, {
      url: homeUrl,
      title: HOME_TITLE[locale],
      description: DESCRIPTION[locale],
    }),
  };
}
