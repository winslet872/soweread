# 部署到 Cloudflare Workers

2026-12 起網站從 Vercel 搬到 Cloudflare Workers（Vercel 帳號因用量被暫停，回 `402 DEPLOYMENT_DISABLED`）。
Next.js 透過 [OpenNext Cloudflare 轉接器](https://opennext.js.org/cloudflare) 跑在 Workers 上；資料庫仍是 Neon。

## 架構對照

| 用途 | Vercel 時期 | Cloudflare |
|---|---|---|
| 執行環境 | Vercel Functions | Worker `soweread`（`wrangler.jsonc`） |
| 資料庫 | Neon（Prisma 原生引擎） | Neon（Prisma `engineType = "client"` + `@prisma/adapter-neon`） |
| 後台圖片上傳 | Vercel Blob | R2 bucket `soweread-uploads`（綁定 `UPLOADS_BUCKET`） |
| ISR 頁面快取 | Vercel 內建 | R2 `soweread-opennext-cache` + D1 `soweread-tag-cache` + Durable Object 佇列 |
| 每日 WordPress 同步 | `vercel.json` cron | GitHub Actions `.github/workflows/wordpress-sync.yml` |
| 圖片最佳化（next/image） | Vercel | Cloudflare Images（綁定 `IMAGES`） |

打包後壓縮約 2.8 MB，Workers 免費方案上限 3 MB；若再加大量相依套件超過上限，需改用 Workers 付費方案（US$5/月，上限 10 MB）。

## 一次性設定

### 1. 建立 Cloudflare 資源

在 Cloudflare 後台建立（或登入 `npx wrangler login` 後用指令）：

```powershell
npx wrangler r2 bucket create soweread-opennext-cache
npx wrangler r2 bucket create soweread-uploads
npx wrangler d1 create soweread-tag-cache
```

`d1 create` 會印出 `database_id`，貼到 `wrangler.jsonc` 取代 `REPLACE_WITH_D1_DATABASE_ID` 並提交。

### 2. 讓 `soweread-uploads` 可公開讀取

R2 → `soweread-uploads` → Settings → Public access：綁自訂網域（建議 `images.soweread.com`）或開啟 r2.dev 網址。
這個網址就是下面的 `UPLOADS_PUBLIC_URL`。

### 3. 連接 GitHub（Workers Builds）

Workers & Pages → Create → Import a repository → `winslet872/soweread`：

- Production branch：`main`
- Build command：`npx opennextjs-cloudflare build`
- Deploy command：`npx opennextjs-cloudflare deploy`

`deploy` 會自動建立 D1 的 `revalidations` 資料表並上傳預先渲染的頁面快取。

### 4. 環境變數：建置與執行兩邊都要填

首頁等頁面在**建置時**就預先渲染，`SITE_ROLE` 等角色變數若只在執行環境設定，預先渲染出來的會是錯誤角色的頁面。
所以下列變數要同時填在：

- Settings → **Build** → Variables（建置時）
- Settings → **Variables and Secrets**（執行時；密碼類選 Secret）

growth 知識站（`knowledge.soweread.com`）的一組範例：

| 變數 | 值 | 建置 | 執行 |
|---|---|:-:|:-:|
| `SITE_ROLE_RESOLUTION` | `env` | ✓ | ✓ |
| `SITE_ROLE` | `growth` | ✓ | ✓ |
| `NEXT_PUBLIC_SITE_URL` | `https://knowledge.soweread.com` | ✓ | ✓ |
| `PRIMARY_SITE_URL` | `https://soweread.com` | ✓ | ✓ |
| `GROWTH_ENFORCE_CANONICAL_HOST` | `true` | ✓ | ✓ |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | 原本的 GA 代碼 | ✓ | ✓ |
| `UPLOADS_PUBLIC_URL` | 步驟 2 的網址 | ✓ | ✓ |
| `DATABASE_URL` | Neon 連線字串 | ✓ | ✓（Secret） |
| `GROWTH_DATABASE_URL` | 若有獨立資料庫 | ✓ | ✓（Secret） |
| `SESSION_SECRET`、`ADMIN_EMAIL`、`ADMIN_PASSWORD` | 同 Vercel 時期 | | ✓（Secret） |
| `CRON_SECRET` | 長隨機字串 | | ✓（Secret） |

完整清單與各角色說明見 `.env.production.example`；值從原本的 Vercel 專案設定抄過來即可。
不再需要 `BLOB_READ_WRITE_TOKEN`。

### 5. 網域

Worker `soweread` → Settings → Domains & Routes → 加入 `knowledge.soweread.com`（網域需在 Cloudflare 管理 DNS）。
之後把 DNS 從 Vercel 指過來。

### 6. 每日 WordPress 同步

GitHub `winslet872/soweread` → Settings → Secrets and variables → Actions：

- Secret `CRON_SECRET`：與 Worker 的 `CRON_SECRET` 相同
- Variable `WORDPRESS_SYNC_URL`：負責同步的那個部署的 `/api/sync/wordpress` 完整網址

growth 角色會回 `skipped: true`，不寫入任何資料；只有 primary／backup 角色真的會同步。
可在 Actions 頁面手動執行一次「WordPress sync」確認。

## 舊的 Vercel Blob 圖片

既有文章裡的圖片網址仍指向 `*.public.blob.vercel-storage.com`，`next.config.ts` 仍允許這個網域。
Vercel 帳號停用後這些圖片可能也無法讀取；需要從 Vercel 下載後上傳到 `soweread-uploads`，再把資料庫裡的網址換掉。

## 本機開發與預覽

- 一般開發照舊：`npm run dev`（`next.config.ts` 會模擬 R2／D1 綁定）。
- 在 Workers 執行環境預覽：把變數寫進 `.dev.vars`（已列入 .gitignore），然後

  ```powershell
  npm run cf:preview
  ```

- Windows 上 OpenNext 打包需要建立符號連結：要開啟「開發人員模式」或改用 WSL；正式建置在 Cloudflare 的 Linux 上進行，不受影響。

## Prisma 注意事項

schema 改用 Rust-free client（`engineType = "client"`），**每個 `PrismaClient` 都必須帶 driver adapter**：

- 網站程式：`src/lib/prisma.ts`（Workers 上每個請求各自建立用戶端）
- Node 腳本：一律用 `prisma/create-client.mjs` 的 `createPrismaClient()`，不要直接 `new PrismaClient()`

`prisma migrate`／`db push` 等 CLI 指令不受影響，照舊使用 `DATABASE_DIRECT_URL`。
