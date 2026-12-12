import type { Metadata } from "next";
import { TopicPageView, topicMetadata, topicStaticParams } from "@/components/growth-pages/topic-page";

// Built once at export time: every slug comes from generateStaticParams, and
// any other slug is a 404 (served from 404.html), never rendered on demand.
// Content changes go live with the next build (see docs/cloudflare-deploy.md).
export const dynamicParams = false;
export async function generateStaticParams() {
  return topicStaticParams("zh");
}

type TopicPageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: TopicPageProps): Promise<Metadata> {
  const { slug } = await params;
  return topicMetadata("zh", slug);
}

export default async function TopicHubPage({ params }: TopicPageProps) {
  const { slug } = await params;
  return <TopicPageView locale="zh" slug={slug} />;
}
