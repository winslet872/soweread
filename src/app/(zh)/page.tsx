import type { Metadata } from "next";
import { GrowthHome } from "@/components/growth-home";
import { getLocalizedKnowledge } from "@/lib/growth/knowledge-locale";
import { languageAlternates } from "@/lib/growth/locale";
import { getGrowthSiteConfig } from "@/lib/request-site-config";

// 知識站首頁要宣告中英文互指（hreflang）；只在首頁設定，不放進 root layout，
// 否則沒有自訂 alternates 的頁面會繼承到首頁的 hreflang。
export async function generateMetadata(): Promise<Metadata> {
  const siteConfig = await getGrowthSiteConfig();
  return { alternates: languageAlternates(siteConfig.canonicalBaseUrl, "zh", "/") };
}

export default async function HomePage() {
  const siteConfig = await getGrowthSiteConfig();
  const { knowledge } = await getLocalizedKnowledge("zh", siteConfig);
  return <GrowthHome baseUrl={siteConfig.canonicalBaseUrl} knowledge={knowledge} locale="zh" />;
}
