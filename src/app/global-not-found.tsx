import type { Metadata } from "next";
import Link from "next/link";
import { GrowthShell } from "@/components/growth-shell";
import { RootDocument } from "@/components/root-document";

// The site has two root layouts, (zh) and en, so no single layout can wrap a
// 404 page: this file is the whole document. The static export writes it to
// 404.html, which Cloudflare serves (with status 404) for any URL that has no
// file, in either language, so the page is bilingual.
export const metadata: Metadata = {
  title: "找不到頁面 Page not found｜潤讀知識站",
  robots: { index: false, follow: true },
};

export default function GlobalNotFound() {
  return (
    <RootDocument locale="zh">
      <GrowthShell breadcrumbs={[]} isFixture={false}>
        <h1>找不到這個頁面</h1>
        <p>網址可能打錯了，或這一頁已經移除。</p>
        <p>
          <Link href="/">回知識站首頁</Link>
          {" · "}
          <Link href="/entities">名詞索引</Link>
          {" · "}
          <Link href="/topics">主題</Link>
        </p>
        <h2 lang="en">Page not found</h2>
        <p lang="en">
          The address may be mistyped, or the page has been removed.{" "}
          <Link href="/en" hrefLang="en">
            Go to the English home page
          </Link>
          .
        </p>
      </GrowthShell>
    </RootDocument>
  );
}
