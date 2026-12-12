import type { Metadata } from "next";
import {
  EntityPageView,
  entityMetadata,
  entityStaticParams,
} from "@/components/growth-pages/entity-page";

// Built once at export time: every slug comes from generateStaticParams, and
// any other slug is a 404 (served from 404.html), never rendered on demand.
// Content changes go live with the next build (see docs/cloudflare-deploy.md).
export const dynamicParams = false;
export async function generateStaticParams() {
  return entityStaticParams("zh");
}

type EntityPageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: EntityPageProps): Promise<Metadata> {
  const { slug } = await params;
  return entityMetadata("zh", slug);
}

export default async function EntityPage({ params }: EntityPageProps) {
  const { slug } = await params;
  return <EntityPageView locale="zh" slug={slug} />;
}
