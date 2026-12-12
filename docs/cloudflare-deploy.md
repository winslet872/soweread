# 部署到 Cloudflare Workers

知識站 `https://knowledge.soweread.com` 由 Cloudflare Worker `soweread` 服務。
2026-12-12 起是**純靜態網站**：`next build` 以 `output: "export"` 把每一頁輸出成 HTML 檔，Cloudflare 直接把檔案當成 Workers 靜態資產送出，請求進來時不執行任何伺服器程式。做法和主站 soweread.com（Astro 靜態網站）一樣。

## 架構

```
GitHub main ──push──▶ Workers Builds
                       │ npm run build
                       │   next build（連 Neon 讀知識庫，產生 out/）
                       │   scripts/flatten-export-segments.mjs
                       │ npx wrangler deploy
                       ▼
                     Worker soweread
                       ├─ out/ 的檔案（靜態資產）：所有頁面、sitemap.xml、robots.txt、llms.txt、_next/static
                       └─ worker/index.js：只處理找不到檔案的網址，回 out/404.html（狀態 404）
```

| 項目 | 現況 |
|---|---|
| 頁面產生 | 建置時一次產生。`next build` 路由表裡公開頁全部是 ○（Static）或 ●（SSG），不可以有 ƒ（Dynamic） |
| 網址對應 | `/entities/glyphosate` → `out/entities/glyphosate.html`（`html_handling: auto-trailing-slash`；結尾多一個 `/` 會 307 到無斜線版） |
| `<html lang>` | 兩個根 layout 各自寫死：`src/app/(zh)/layout.tsx` 是 `zh-Hant-TW`，`src/app/en/layout.tsx` 是 `en` |
| 404 | `src/app/global-not-found.tsx`（中英雙語）→ `out/404.html`，由 `not_found_handling: "404-page"` 送出 |
| 快取標頭 | `public/_headers`：`/_next/static/*` 一年 immutable；HTML 用 Cloudflare 預設（ETag 驗證） |
| 資料庫 | Neon，只在建置時讀。資料庫連不上或是空的，建置會**失敗**，不會部署空網站（`src/lib/growth/knowledge.ts`） |
| 角色 | 建置環境必須解析成健康的 growth 角色，否則建置失敗（`src/lib/request-site-config.ts` 的 `getGrowthSiteConfig`） |
| 自訂網域 | Worker Custom Domain `knowledge.soweread.com`（Production） |
| workers.dev | 關閉（`workers_dev: false`）。原本由 Next 的 proxy 308 到正式網域，靜態網站沒有 proxy 了，所以直接關掉；分支預覽網址（`preview_urls`）保留 |

### 為什麼改成純靜態（2026-12-12）

改版前用 OpenNext 讓 Next.js 伺服器跑在 Worker 裡，每個請求都要執行 Worker：Next 的 proxy、路由、R2 快取讀取，冷啟動時還要載入 Next 伺服器模組。
Workers 免費方案每次請求 CPU 上限 10 ms，首頁一次請求用了 17 ms，整站變成 503（error 1102）。被中斷的 isolate 接著出現 `components.ComponentMod.handler is not a function` 等模組載入錯誤，`/robots.txt`、`/api/health` 回 500。
另一個加重因素是 commit 777adae 在根 layout 用 `headers()` 讀語系，讓全站變成每次請求即時渲染，詞條頁的 `revalidate = 3600` 快取也跟著失效。

改成靜態資產後：

- 頁面請求完全不執行 Worker 程式，沒有 CPU 上限的問題，也不計入 Workers 每日 10 萬次請求額度（靜態資產請求免費、不限量）
- 沒有打包大小上限的問題（OpenNext 打包後 2.8 MB，免費方案上限 3 MB）
- 不再需要 R2 快取、D1 標籤快取和 Durable Object 佇列

代價（已移除，git 歷史保留，最後一版是 commit 9c8ed3a）：

- 後台 `/admin`（文章與分類管理，只管 growth 資料庫裡 0 筆的 `Post`／`Category`）
- `/api/upload`（R2 圖片上傳）、`/api/sync/wordpress`、`/api/auth/logout`、`/api/health`、`/status`
- `src/proxy.ts`（角色路徑隔離、正式網域 308、`x-site-lang`）
- primary 角色頁面：`/blog`、`/categories`、`/story`、`/contact`、`/privacy`、`/rss.xml`（growth 角色本來就回 404）
- ISR：內容更新要重新建置（見下方「內容更新」）

## 內容更新：一定要重新建置

頁面在建置時從資料庫產生，所以：

| 改了什麼 | 線上怎麼更新 |
|---|---|
| 程式碼、`src/data/primary-articles*.ts`（主站文章索引同步 PR） | 合併到 `main`，Workers Builds 自動重建 |
| growth 資料庫內容（`Growth content seed` workflow 寫入） | workflow 寫入後的「Rebuild the knowledge site」步驟呼叫 Deploy Hook 重建 `main` |
| 其他直接改資料庫的情況 | 到 Workers → `soweread` → Deployments 對 `main` 重新部署，或手動呼叫 Deploy Hook |

Deploy Hook 設定（一次性）：Workers → `soweread` → Settings → Builds → Deploy Hooks → 新增，分支選 `main`。
把產生的網址存成 GitHub repo secret `CF_DEPLOY_HOOK_URL`。網址本身就是憑證，外洩的話刪掉重建即可。
沒設定這個 secret 時，workflow 會留下警告，提醒手動重新部署。

## growth 管線（不受影響）

`.github/workflows/growth.yml`、`growth-geo.yml` 直接讀寫 Neon、呼叫 Google／Gemini API，不經過網站。
唯一會連網站的是週報的收錄檢查：它讀線上的 `robots.txt` 和 `sitemap.xml`，兩者都仍由建置產生、格式不變。

## Workers Builds 設定

Workers & Pages → `soweread` → Settings → Builds（連接 `winslet872/soweread`）：

| 欄位 | 值 |
|---|---|
| Production branch | `main` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Non-production branch deploy command | `npx wrangler versions upload` |

（OpenNext 時期是 `npx opennextjs-cloudflare build`／`deploy`，改版後要換成上表。）

### 建置變數

全部設在 Settings → Build → Variables and secrets。執行時不跑任何程式，所以 Worker 的 Runtime variables／secrets 都不再被讀取，可以刪除。

| 變數 | 值 |
|---|---|
| `SITE_ROLE_RESOLUTION` | `env` |
| `SITE_ROLE` | `growth` |
| `NEXT_PUBLIC_SITE_URL` | `https://knowledge.soweread.com` |
| `PRIMARY_SITE_URL` | `https://soweread.com` |
| `GROWTH_ENFORCE_CANONICAL_HOST` | `true`（建置時只影響設定檢查，沒有轉址） |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | `G-FSYTV0011X` |
| `GROWTH_SITE_VERIFICATION` | Search Console meta tag token（尚未設定） |
| `DATABASE_URL`、`GROWTH_DATABASE_URL` | growth Neon pooled URL（Secret） |

不需要了：`UPLOADS_PUBLIC_URL`、`DATABASE_DIRECT_URL`（只有 Prisma CLI 與 GitHub Actions 用）、`SESSION_SECRET`、`ADMIN_EMAIL`、`ADMIN_PASSWORD`、`CRON_SECRET`。
完整說明見 `.env.production.example`。

## 本機建置與預覽

```powershell
npm run build        # next build → out/，再補齊 RSC 預取檔名
npm run cf:preview   # build 後用 wrangler dev 在 http://127.0.0.1:8787 預覽
```

建置需要上面的建置變數（`DATABASE_URL` 可放 `.env.local`）。沒有資料庫時可設 `GROWTH_CONTENT_SOURCE=module` 改用 `src/data/growth-content.ts`（或 `npm run dev:growth` 跑開發伺服器）。

### `scripts/flatten-export-segments.mjs`

Next 16 靜態輸出把每頁的 RSC 預取檔寫在巢狀資料夾（`entities/glyphosate/__next.!KHpoKQ/entities/$d$slug/__PAGE__.txt`），但瀏覽器端路由是用點號連接的平面檔名去要（`entities/glyphosate/__next.!KHpoKQ.entities.$d$slug.__PAGE__.txt`）。
不補的話，每個站內連結的預取都會 404，而 404 會執行 Worker。這個腳本在 `npm run build` 最後把巢狀檔案複製成平面檔名。升級 Next 後若輸出格式改變，腳本會在找得到資料夾卻沒有檔案時報錯。

## 部署後驗證

```powershell
foreach ($p in "/", "/en", "/entities/glyphosate", "/robots.txt", "/sitemap.xml") { 1..20 | ForEach-Object { (curl.exe -s -o NUL -w "%{http_code}" "https://knowledge.soweread.com$p") } | Group-Object | ForEach-Object { "$p $($_.Name) x$($_.Count)" } }
```

```powershell
npx wrangler tail soweread --format json
```

正常情況下頁面請求不會出現在 tail（沒有執行 Worker）；只有不存在的網址會出現，且 `outcome` 是 `ok`。

## Cloudflare 資源

| 資源 | 名稱 | 現況 |
|---|---|---|
| Worker | `soweread` | 靜態資產 + `worker/index.js` |
| 自訂網域 | `knowledge.soweread.com` | Worker Custom Domain，Production |
| R2 | `soweread-opennext-cache` | 已不使用（OpenNext ISR 快取），可刪除 |
| R2 | `soweread-uploads` | 已不綁定；`images.soweread.com` 上既有的檔案仍可公開讀取 |
| D1 | `soweread-tag-cache` | 已不使用，可刪除 |
| Durable Object | `DOQueueHandler` | `wrangler.jsonc` 的 migration `v2` 刪除 |

## 歷史紀錄

### 2026-12-06：從 Vercel 搬到 Cloudflare（OpenNext）

Vercel 帳號因用量被暫停（`402 DEPLOYMENT_DISABLED`），改用 [OpenNext Cloudflare](https://opennext.js.org/cloudflare) 跑在 Workers 上（PR #39、#40）。當時踩到的坑：

- **只設建置變數，執行時會跑成 primary 角色**：非機密的執行時變數要寫在 `wrangler.jsonc` 的 `vars`。（靜態輸出後已無執行時變數。）
- **建置時沒有資料庫，首頁會是空的**：建置變數必須有 `DATABASE_URL`、`GROWTH_DATABASE_URL`。（靜態輸出後改成直接讓建置失敗。）
- **後台新增變數要按頁面底部的 Save**，否則不會存。
- **`wrangler secret bulk` 被拒**：有「已上傳未部署」的預覽版本時要改用 `wrangler versions secret bulk`。

舊的 Vercel Blob 圖片不需遷移（2026-12-06 確認）：growth 資料庫所有 text、varchar、jsonb 欄位都沒有 `*.public.blob.vercel-storage.com` 網址。

### 2026-12-12：改成純靜態輸出

見上方「為什麼改成純靜態」。

## Prisma 注意事項

schema 用 Rust-free client（`engineType = "client"`），**每個 `PrismaClient` 都必須帶 driver adapter**：

- 網站建置：`src/lib/prisma.ts`
- Node 腳本：一律用 `prisma/create-client.mjs` 的 `createPrismaClient()`，不要直接 `new PrismaClient()`

`prisma migrate`／`db push` 等 CLI 指令照舊使用 `DATABASE_DIRECT_URL`。
