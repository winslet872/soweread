import type { MetadataRoute } from "next";
import { growthContentEn } from "@/data/growth-content-en";
import { getGrowthKnowledge } from "@/lib/growth/knowledge";
import { HREFLANG, localePath } from "@/lib/growth/locale";
import { localizeKnowledge } from "@/lib/growth/localize";
import {
  publishedArticles,
  publishedEntities,
  publishedTopics,
  siteLastModified,
  topicLastModified,
} from "@/lib/growth/knowledge-core";
import { getGrowthSiteConfig } from "@/lib/request-site-config";

// Written to out/sitemap.xml at build time.
export const dynamic = "force-static";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const config = await getGrowthSiteConfig();
  return growthSitemap(config.canonicalBaseUrl);
}

// Unknown dates omit lastmod rather than claim "now"; see latestDate().
function lastModifiedOf(date: string | null): { lastModified?: Date } {
  return date ? { lastModified: new Date(date) } : {};
}

async function growthSitemap(baseUrl: string): Promise<MetadataRoute.Sitemap> {
  const { knowledge } = await getGrowthKnowledge();
  const siteModified = lastModifiedOf(siteLastModified(knowledge));

  // 有英文版的頁面，中英兩筆都列出並互相宣告 hreflang；沒有英文版的只列中文。
  type Entry = MetadataRoute.Sitemap[number];
  const pair = (path: string, rest: Omit<Entry, "url">, hasEnglish: boolean): Entry[] => {
    const zhUrl = `${baseUrl}${path === "/" ? "" : path}`;
    if (!hasEnglish) return [{ url: zhUrl, ...rest }];
    const enUrl = `${baseUrl}${localePath("en", path)}`;
    const alternates = {
      languages: { [HREFLANG.zh]: zhUrl, [HREFLANG.en]: enUrl, "x-default": zhUrl },
    };
    return [
      { url: zhUrl, ...rest, alternates },
      { url: enUrl, ...rest, alternates },
    ];
  };

  const english = localizeKnowledge(knowledge, "en", growthContentEn);
  const englishTopics = new Set(publishedTopics(english).map((topic) => topic.slug));
  const englishEntities = new Set(publishedEntities(english).map((entity) => entity.slug));

  return [
    ...pair("/", { ...siteModified, changeFrequency: "weekly", priority: 1 }, true),
    ...pair("/topics", { ...siteModified, changeFrequency: "weekly", priority: 0.9 }, true),
    ...pair("/entities", { ...siteModified, changeFrequency: "weekly", priority: 0.9 }, true),
    // /reading and /en/reading list the primary site's articles; we hold no change date for them.
    ...pair("/reading", { changeFrequency: "weekly", priority: 0.6 }, true),
    ...publishedTopics(knowledge).flatMap((topic) =>
      pair(
        `/topics/${topic.slug}`,
        {
          ...lastModifiedOf(topicLastModified(knowledge, topic.slug)),
          changeFrequency: "weekly",
          priority: 0.8,
        },
        englishTopics.has(topic.slug)
      )
    ),
    ...publishedEntities(knowledge).flatMap((entity) =>
      pair(
        `/entities/${entity.slug}`,
        { ...lastModifiedOf(entity.dateModified), changeFrequency: "monthly", priority: 0.7 },
        englishEntities.has(entity.slug)
      )
    ),
    ...publishedArticles(knowledge).map((article) => ({
      url: `${baseUrl}/articles/${article.slug}`,
      ...lastModifiedOf(article.dateModified ?? article.datePublished),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];
}
