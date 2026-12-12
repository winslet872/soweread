import type { Metadata } from "next";
import { RootDocument } from "@/components/root-document";
import { growthRootMetadata } from "@/lib/growth/root-metadata";

// Root layout of the Traditional Chinese pages (everything outside /en).
// app/en/layout.tsx is the other root layout, so each language can hard-code
// <html lang> and every page stays static.
export async function generateMetadata(): Promise<Metadata> {
  return growthRootMetadata("zh");
}

export default function ChineseRootLayout({ children }: { children: React.ReactNode }) {
  return <RootDocument locale="zh">{children}</RootDocument>;
}
