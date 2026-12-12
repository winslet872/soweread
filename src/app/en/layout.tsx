import type { Metadata } from "next";
import { RootDocument } from "@/components/root-document";
import { growthRootMetadata } from "@/lib/growth/root-metadata";

// Root layout of the English pages under /en, with <html lang="en"> and the
// English title template. app/(zh)/layout.tsx is the Chinese root layout.
export async function generateMetadata(): Promise<Metadata> {
  return growthRootMetadata("en");
}

export default function EnglishRootLayout({ children }: { children: React.ReactNode }) {
  return <RootDocument locale="en">{children}</RootDocument>;
}
