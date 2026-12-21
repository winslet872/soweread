import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GrowthArticleJsonLd } from "@/components/growth-json-ld";
import { GrowthShell, PrimaryCta, SourceList } from "@/components/growth-shell";
import { FaqPageJsonLd } from "@/components/json-ld";
import { getGrowthKnowledge } from "@/lib/growth/knowledge";
import { growthOpenGraph } from "@/lib/growth/locale";
import {
  findPublicArticle,
  findPublicEntity,
  findPublicTopic,
  publishedArticles,
  sourcesByIds,
} from "@/lib/growth/knowledge-core";
import { primaryArticles } from "@/data/primary-articles";
import { primaryArticlesForTopic } from "@/lib/growth/primary-articles";

// Built once at export time: every slug comes from generateStaticParams, and
// any other slug is a 404 (served from 404.html), never rendered on demand.
// Content changes go live with the next build (see docs/cloudflare-deploy.md).
export const dynamicParams = false;
export async function generateStaticParams() {
  const { knowledge } = await getGrowthKnowledge();
  return publishedArticles(knowledge).map((article) => ({ slug: article.slug }));
}


type ArticlePageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const { config, knowledge } = await getGrowthKnowledge();
  if (!config.canServeGrowthContent) return { robots: { index: false, follow: false } };

  const article = findPublicArticle(knowledge, slug);
  if (!article) return { robots: { index: false, follow: false } };

  const url = `${config.canonicalBaseUrl}/articles/${article.slug}`;

  return {
    title: article.seoTitle || article.title,
    description: article.seoDescription || article.summary,
    alternates: { canonical: url },
    robots: config.metaRobots,
    // 經過 growthOpenGraph 才會帶 og:image 與 og:site_name（自己寫的整包會漏掉）。
    openGraph: {
      ...growthOpenGraph("zh", {
        type: "article",
        url,
        title: article.seoTitle || article.title,
        description: article.seoDescription || article.summary,
      }),
      ...(article.datePublished ? { publishedTime: article.datePublished } : {}),
      ...(article.dateModified ? { modifiedTime: article.dateModified } : {}),
    },
  };
}

export default async function GrowthArticlePage({ params }: ArticlePageProps) {
  const { slug } = await params;
  const { config, knowledge } = await getGrowthKnowledge();
  if (!config.canServeGrowthContent) notFound();

  const article = findPublicArticle(knowledge, slug);
  if (!article) notFound();

  const topic = article.topicSlug ? findPublicTopic(knowledge, article.topicSlug) : null;
  const entities = article.entitySlugs
    .map((entitySlug) => findPublicEntity(knowledge, entitySlug))
    .filter((entity): entity is NonNullable<typeof entity> => entity !== null);
  const sources = sourcesByIds(knowledge, article.sourceIds);
  // 只取已公開的主題：草稿主題不該把主站文章連出去。
  const relatedPrimary = primaryArticlesForTopic(primaryArticles, topic ? topic.slug : null, {
    excludeUrl: article.primaryCtaUrl,
  });

  const breadcrumbs = [
    { name: "首頁", href: "/" },
    { name: "知識主題", href: "/topics" },
    ...(topic ? [{ name: topic.name, href: `/topics/${topic.slug}` }] : []),
    { name: article.title, href: `/articles/${article.slug}` },
  ];

  return (
    <>
      <GrowthArticleJsonLd
        baseUrl={config.canonicalBaseUrl}
        article={article}
        breadcrumbs={breadcrumbs}
        sources={sources}
        mentionedEntities={entities}
      />
      {article.faq?.length ? <FaqPageJsonLd items={article.faq} /> : null}
      <GrowthShell isFixture={knowledge.isFixture} breadcrumbs={breadcrumbs}>
        <article className="growth-article">
          <h1>{article.title}</h1>

          <p className="growth-byline">
            {article.authorName}
            {/* 審閱者只在真的有人審閱過時才顯示。沒有審閱者時保持沉默，
                而不是宣告「尚未審閱」——那對讀者沒有用，卻會出現在每一篇上。 */}
            {article.reviewerName ? `｜審閱：${article.reviewerName}` : ""}
            {article.datePublished ? `｜發布 ${article.datePublished}` : ""}
            {article.dateModified && article.dateModified !== article.datePublished
              ? `｜更新 ${article.dateModified}`
              : ""}
          </p>

          <p className="growth-lede">{article.summary}</p>

          <div className="growth-article-body">
            {article.content.split("\n\n").map((paragraph) => (
              <p key={paragraph.slice(0, 24)}>{paragraph}</p>
            ))}
          </div>

          {topic ? (
            <p className="growth-parent-topic">
              所屬主題：<Link href={`/topics/${topic.slug}`}>{topic.name}</Link>
            </p>
          ) : null}

          {entities.length ? (
            <section aria-labelledby="article-entities">
              <h2 id="article-entities">本文提到的實體</h2>
              <ul className="growth-entity-list">
                {entities.map((entity) => (
                  <li key={entity.slug}>
                    <Link href={`/entities/${entity.slug}`}>{entity.name}</Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {article.faq?.length ? (
            <section aria-labelledby="article-faq">
              <h2 id="article-faq">常見問題</h2>
              <dl>
                {article.faq.map((item) => (
                  <div key={item.question}>
                    <dt><strong>{item.question}</strong></dt>
                    <dd>{item.answer}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}

          <SourceList sources={sources} />

          {relatedPrimary.length ? (
            <section aria-labelledby="article-primary-reading">
              <h2 id="article-primary-reading">潤讀主站延伸閱讀</h2>
              <ul className="growth-entity-list">
                {relatedPrimary.map((item) => (
                  <li key={item.url}>
                    <a href={item.url}>{item.title}</a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {article.primaryCtaUrl ? (
            <PrimaryCta
              href={article.primaryCtaUrl}
              label={article.primaryCtaLabel || "前往潤讀主站"}
            />
          ) : null}
        </article>
      </GrowthShell>
    </>
  );
}
