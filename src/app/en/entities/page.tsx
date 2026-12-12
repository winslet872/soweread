import type { Metadata } from "next";
import { GlossaryView, glossaryMetadata } from "@/components/growth-pages/index-pages";

export async function generateMetadata(): Promise<Metadata> {
  return glossaryMetadata("en");
}

export default async function EntitiesIndexPage() {
  return <GlossaryView locale="en" />;
}
