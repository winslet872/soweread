import { NextRequest, NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { isAuthenticated } from "@/lib/auth";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};
const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(request: NextRequest) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "未授權" }, { status: 401 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const bucket = env.UPLOADS_BUCKET;
  const publicBaseUrl = process.env.UPLOADS_PUBLIC_URL?.trim().replace(/\/+$/, "");

  if (!bucket || !publicBaseUrl) {
    return NextResponse.json(
      { error: "尚未設定圖片儲存空間：需要 R2 綁定 UPLOADS_BUCKET 與環境變數 UPLOADS_PUBLIC_URL。" },
      { status: 500 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "未收到檔案" }, { status: 400 });
    }

    const extension = ALLOWED_TYPES[file.type];
    if (!extension) {
      return NextResponse.json({ error: "僅支援 JPEG、PNG、WebP、GIF 格式" }, { status: 400 });
    }

    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json({ error: "檔案大小不得超過 10 MB" }, { status: 400 });
    }

    // Keep the readable part of the original name, plus a random suffix so
    // uploads never overwrite each other (same behaviour as Vercel Blob's
    // addRandomSuffix).
    const baseName =
      file.name
        .replace(/\.[^.]+$/, "")
        .normalize("NFKC")
        .replace(/[^\p{L}\p{N}_-]+/gu, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 60) || "image";
    const key = `uploads/${baseName}-${crypto.randomUUID().slice(0, 8)}.${extension}`;

    await bucket.put(key, await file.arrayBuffer(), {
      httpMetadata: {
        contentType: file.type,
        cacheControl: "public, max-age=31536000, immutable",
      },
    });

    return NextResponse.json({ url: `${publicBaseUrl}/${key.split("/").map(encodeURIComponent).join("/")}` });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "上傳失敗";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
