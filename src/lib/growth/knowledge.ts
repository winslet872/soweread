import "server-only";

import { growthContent } from "@/data/growth-content";
import { growthFixture } from "@/data/growth-fixture";
import { getPrismaForRole } from "@/lib/prisma";
import { getGrowthSiteConfig } from "@/lib/request-site-config";
import type { SiteConfig } from "@/lib/site-config";
import { parseFaq } from "./faq";
import {
  type GrowthKnowledge,
  type PublicationStatus,
} from "./knowledge-core";

/**
 * Load the growth knowledge graph. Runs at build time: the site is a static
 * export, so whatever this returns is what gets deployed.
 *
 * Fails closed, and for a static build failing closed means failing the build:
 *  1. A build environment that is not a healthy growth role throws (see
 *     getGrowthSiteConfig), so a misconfigured build can never export a site.
 *  2. The datasource is selected by role, so the growth pages physically cannot
 *     read the backup database that holds the WordPress mirror.
 *  3. An unreachable or empty database throws instead of exporting a site with
 *     no topics or entities, unless an offline fallback was explicitly enabled.
 */
export async function getGrowthKnowledge(
  config?: SiteConfig
): Promise<{ config: SiteConfig; knowledge: GrowthKnowledge }> {
  const resolved = config ?? (await getGrowthSiteConfig());
  const knowledge = await loadKnowledgeOnce(resolved);
  return { config: resolved, knowledge };
}

// Every page of the export asks for the same graph; load it once per build
// worker instead of running five queries per page.
let knowledgePromise: Promise<GrowthKnowledge> | null = null;

function loadKnowledgeOnce(config: SiteConfig): Promise<GrowthKnowledge> {
  if (!knowledgePromise) {
    knowledgePromise = loadKnowledge(config).catch((error) => {
      knowledgePromise = null;
      throw error;
    });
  }
  return knowledgePromise;
}

async function loadKnowledge(config: SiteConfig): Promise<GrowthKnowledge> {
  let rows;
  try {
    const prisma = getPrismaForRole(config.siteRole);
    const [topics, entities, relations, sources, articles] = await Promise.all([
      prisma.topic.findMany({ include: { entities: true } }),
      prisma.entity.findMany({ include: { topics: true, sources: true } }),
      prisma.entityRelation.findMany({
        include: { subjectEntity: true, objectEntity: true },
      }),
      prisma.source.findMany(),
      prisma.growthArticle.findMany({
        include: { topic: true, entities: { include: { entity: true } }, sources: true },
      }),
    ]);
    rows = { topics, entities, relations, sources, articles };
  } catch (error) {
    // A growth database that is unreachable must not fall back to any other
    // deployment's data. Use an offline fallback only when it was explicitly
    // enabled; otherwise stop the build.
    return offlineFallback(error);
  }

  const { topics, entities, relations, sources, articles } = rows;
  if (!topics.length && !entities.length && !articles.length) {
    return offlineFallback(new Error("The growth database has no topics, entities or articles."));
  }

  return {
    isFixture: false,
    topics: topics.map((topic) => ({
      id: topic.id,
      slug: topic.slug,
      name: topic.name,
      summary: topic.summary,
      definition: topic.definition,
      keyQuestions: parseStringArray(topic.keyQuestionsJson),
      publicationStatus: topic.publicationStatus as PublicationStatus,
      seoTitle: topic.seoTitle,
      seoDescription: topic.seoDescription,
      sortOrder: topic.sortOrder,
      reviewedAt: topic.reviewedAt?.toISOString().slice(0, 10) ?? null,
      createdAt: topic.createdAt.toISOString().slice(0, 10),
      updatedAt: topic.updatedAt.toISOString().slice(0, 10),
    })),
    entities: entities.map((entity) => ({
      id: entity.id,
      slug: entity.slug,
      entityType: entity.entityType,
      name: entity.name,
      aliases: parseStringArray(entity.aliasesJson),
      description: entity.description,
      canonicalUrl: entity.canonicalUrl,
      publicationStatus: entity.publicationStatus as PublicationStatus,
      seoTitle: entity.seoTitle,
      seoDescription: entity.seoDescription,
      reviewedAt: entity.reviewedAt?.toISOString().slice(0, 10) ?? null,
      dateModified: entity.dateModified?.toISOString().slice(0, 10) ?? null,
      createdAt: entity.createdAt.toISOString().slice(0, 10),
      updatedAt: entity.updatedAt.toISOString().slice(0, 10),
      topicSlugs: topics
        .filter((topic) => topic.entities.some((link) => link.entityId === entity.id))
        .map((topic) => topic.slug),
      sourceIds: entity.sources.map((link) => link.sourceId),
    })),
    relations: relations.map((relation) => ({
      id: relation.id,
      subjectSlug: relation.subjectEntity.slug,
      predicate: relation.predicate,
      objectSlug: relation.objectEntity.slug,
      sourceId: relation.sourceId,
      confidence: relation.confidence,
      note: relation.note,
    })),
    sources: sources.map((source) => ({
      id: source.id,
      title: source.title,
      publisher: source.publisher,
      url: source.url,
      sourceType: source.sourceType,
      publishedAt: source.publishedAt?.toISOString().slice(0, 10) ?? null,
      retrievedAt: source.retrievedAt.toISOString().slice(0, 10),
      note: source.note,
    })),
    articles: articles.map((article) => ({
      id: article.id,
      slug: article.slug,
      title: article.title,
      summary: article.summary,
      content: article.content,
      editorialStatus: article.editorialStatus as PublicationStatus,
      authorName: article.authorName,
      reviewerName: article.reviewerName,
      seoTitle: article.seoTitle,
      seoDescription: article.seoDescription,
      primaryCtaUrl: article.primaryCtaUrl,
      primaryCtaLabel: article.primaryCtaLabel,
      datePublished: article.datePublished?.toISOString().slice(0, 10) ?? null,
      dateModified: article.dateModified?.toISOString().slice(0, 10) ?? null,
      topicSlug: article.topic?.slug ?? null,
      entitySlugs: article.entities.map((link) => link.entity.slug),
      sourceIds: article.sources.map((link) => link.sourceId),
      faq: parseFaq(article.faqJson),
    })),
  };
}

/**
 * Offline fallback, used only when the growth database is empty or unreachable.
 * With neither option set the build fails with `cause`.
 *
 * Two mutually exclusive sources, both opt-in:
 *
 *  - `GROWTH_CONTENT_SOURCE=module` serves the reviewed content module. That is
 *    real editorial content with verified sources, so it is safe to show to a
 *    reader; it exists so the first batch can be previewed before it is seeded
 *    into a database.
 *  - `GROWTH_USE_FIXTURE=true` serves the fixture, which is TEST DATA with
 *    placeholder sources and carries a visible warning on every page.
 *
 * The content module wins when both are set, because serving reviewed content
 * is always preferable to serving placeholders.
 */
function offlineFallback(cause: unknown): GrowthKnowledge {
  if (process.env.GROWTH_CONTENT_SOURCE === "module") return growthContent;
  if (process.env.GROWTH_USE_FIXTURE === "true") return growthFixture;
  throw new Error(
    "Could not load the growth knowledge base, so the static export would be empty. " +
      "Check DATABASE_URL / GROWTH_DATABASE_URL in the build environment.",
    { cause }
  );
}

function parseStringArray(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}
