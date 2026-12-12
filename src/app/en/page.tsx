import type { Metadata } from "next";
import { GrowthHome } from "@/components/growth-home";
import { getLocalizedKnowledge } from "@/lib/growth/knowledge-locale";
import { growthOpenGraph, languageAlternates, UI } from "@/lib/growth/locale";
import { getGrowthSiteConfig } from "@/lib/request-site-config";

const DESCRIPTION =
  "So We Read Knowledge: a reference site on Taiwanese food safety, nutrition and food labelling, with definitions, scope and traceable sources for every term.";

export async function generateMetadata(): Promise<Metadata> {
  const config = await getGrowthSiteConfig();
  const alternates = languageAlternates(config.canonicalBaseUrl, "en", "/");
  return {
    // absolute：首頁不套用 root layout 的「%s | So We Read」樣板。
    title: { absolute: `${UI.en.siteName} | Terms, definitions and sources` },
    description: DESCRIPTION,
    alternates,
    robots: config.metaRobots,
    openGraph: growthOpenGraph("en", {
      url: alternates.canonical,
      title: UI.en.siteName,
      description: DESCRIPTION,
    }),
  };
}

export default async function EnglishHomePage() {
  const config = await getGrowthSiteConfig();
  const { knowledge } = await getLocalizedKnowledge("en", config);
  return <GrowthHome baseUrl={config.canonicalBaseUrl} knowledge={knowledge} locale="en" />;
}
