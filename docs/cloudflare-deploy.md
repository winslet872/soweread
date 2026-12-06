# 部署到 Cloudflare Workers

2026-12 起網站從 Vercel 搬到 Cloudflare Workers（Vercel 帳號因用量被暫停，回 `402 DEPLOYMENT_DISABLED`）。
Next.js 透過 [OpenNext Cloudflare 轉接器](https://opennext.js.org/cloudflare) 跑在 Workers 上；資料庫仍是 Neon。

## 現況（2026-12-06 完成上線）

`https://knowledge.soweread.com` 已由 Worker `soweread` 服務，Vercel 不再參與。

上線後實測：

- `/api/health`：`role: growth`、`configIssues: 0`、`canonicalBaseUrl: https://knowledge.soweread.com`、`databaseUrlKey: GROWTH_DATABASE_URL`
- `/`、`/en`、`/entities` 各列出 22 則名詞；詞條頁、議題頁、`/reading`、`sitemap.xml`、`robots.txt` 皆 200；`/blog` 404（growth 預期行為）
- 主站 `soweread.com`（WordPress）不受影響

| 資源 | 名稱 | 備註 |
|---|---|---|
| Worker | `soweread` | workers.dev：`soweread.linda-a65.workers.dev`（非正式網域會 308 到正式網域） |
| 自訂網域 | `knowledge.soweread.com` | Worker Custom Domain，Production；原指向 Vercel 的 CNAME 已刪除 |
| R2 | `soweread-opennext-cache` | ISR 快取 |
| R2 | `soweread-uploads` | 後台圖片上傳；公開網域 `images.soweread.com` |
| D1 | `soweread-tag-cache` | revalidatePath 標籤快取 |
| Workers Builds | 連接 `winslet872/soweread` | `main` 自動部署；其他分支只上傳預覽版本（`opennextjs-cloudflare upload`） |

相關 PR：#39（搬遷主體）、#40（執行時變數移入 `wrangler.jsonc`）。

尚未補：`GROWTH_SITE_VERIFICATION`（Search Console meta tag token）。

### 上線過程踩到的坑

- **只設建置變數，執行時會跑成 primary 角色**：第一次部署 `/api/health` 回 `role: primary`、詞條頁 404。非機密的執行時變數要寫在 `wrangler.jsonc` 的 `vars`（#40）。
- **建置時沒有資料庫，首頁會是空的**：`/`、`/en` 沒有 `revalidate`，建置時就固定。建置變數必須有 `DATABASE_URL`、`GROWTH_DATABASE_URL`（Secret），改完要重新建置。
- **後台新增變數要按頁面底部的 Save**，否則不會存。
- **`wrangler secret bulk` 被拒**：推送非 main 分支會產生「已上傳未部署」的預覽版本，此時要改用 `wrangler versions secret bulk`，下次部署會帶上。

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

（2026-12-06 已建立；D1 ID 已寫入 `wrangler.jsonc`。）

### 2. 讓 `soweread-uploads` 可公開讀取

R2 → `soweread-uploads` → Settings → Custom Domains：已綁定 `images.soweread.com`（2026-12-06）。
這個網址就是下面的 `UPLOADS_PUBLIC_URL`。

### 3. 連接 GitHub（Workers Builds）

Workers & Pages → Create → Import a repository → `winslet872/soweread`：

- Production branch：`main`
- Build command：`npx opennextjs-cloudflare build`
- Deploy command：`npx opennextjs-cloudflare deploy`

`deploy` 會自動建立 D1 的 `revalidations` 資料表並上傳預先渲染的頁面快取。

### 4. 環境變數：建置與執行兩邊都要填

首頁等頁面在**建置時**就預先渲染，`SITE_ROLE` 等角色變數若只在執行環境設定，預先渲染出來的會是錯誤角色的頁面。
所以要分兩處設定：

- **建置時**：Settings → Build → Variables and secrets（下表「建置」欄打勾的都要填）
- **執行時、不含密碼的變數**：寫在 `wrangler.jsonc` 的 `vars`，隨程式碼部署。**不要**在後台的 Runtime variables 手動加一般變數：每次 `wrangler deploy` 都會用設定檔覆蓋掉。
- **執行時的密碼與連線字串**：Settings → Runtime variables and secrets，類型選 **Secret**（部署時會保留）

growth 知識站（`knowledge.soweread.com`）的一組範例：

| 變數 | 值 | 建置 | 執行 |
|---|---|:-:|:-:|
| `SITE_ROLE_RESOLUTION` | `env` | ✓ | ✓ |
| `SITE_ROLE` | `growth` | ✓ | ✓ |
| `NEXT_PUBLIC_SITE_URL` | `https://knowledge.soweread.com` | ✓ | ✓ |
| `PRIMARY_SITE_URL` | `https://soweread.com` | ✓ | ✓ |
| `GROWTH_ENFORCE_CANONICAL_HOST` | `true` | ✓ | ✓ |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | `G-FSYTV0011X` | ✓ | ✓ |
| `GROWTH_SITE_VERIFICATION` | Search Console meta tag token | ✓ | ✓ |
| `UPLOADS_PUBLIC_URL` | `https://images.soweread.com` | ✓ | ✓ |
| `DATABASE_URL` | growth Neon pooled URL | ✓ | ✓（Secret） |
| `GROWTH_DATABASE_URL` | 同上（pooled） | ✓ | ✓（Secret） |
| `DATABASE_DIRECT_URL` | growth Neon direct URL | | ✓（Secret） |
| `SESSION_SECRET`、`ADMIN_EMAIL`、`ADMIN_PASSWORD` | 同 Vercel 時期 | | ✓（Secret） |

growth **不要**設 `CRON_SECRET`、`WORDPRESS_API_URL`、`BACKUP_DATABASE_URL`、`GROWTH_SITE_URL`、`BACKUP_SITE_URL`（同 `docs/vercel-deployment-roles.md` §2.1）。
完整清單與各角色說明見 `.env.production.example`；值從原本的 Vercel 專案設定抄過來即可。
不再需要 `BLOB_READ_WRITE_TOKEN`。

### 5. 網域

Worker `soweread` → Domains → Add Domain → 選 zone `soweread.com` → 子網域填 `knowledge`（**不可留空**，留空會綁到主站 `soweread.com` 本身）→ Production。
若已有同名 DNS 紀錄（例如原本指向 Vercel 的 CNAME），要先到 DNS 刪除，否則會被拒絕。

### 6. 每日 WordPress 同步

GitHub `winslet872/soweread` → Settings → Secrets and variables → Actions：

- Secret `CRON_SECRET`：與 Worker 的 `CRON_SECRET` 相同
- Variable `WORDPRESS_SYNC_URL`：負責同步的那個部署的 `/api/sync/wordpress` 完整網址

目前只有 growth 站，**不需要設定**：兩個值都沒設時排程會直接略過（不會每天報錯）。日後開 primary／backup 部署才需要填。
可在 Actions 頁面手動執行一次「WordPress sync」確認。

## 舊的 Vercel Blob 圖片：不需遷移（2026-12-06 確認）

掃描 growth 資料庫所有 text、varchar、jsonb 欄位（含 `Post.content`、`Post.coverImage`），沒有任何 `*.public.blob.vercel-storage.com` 網址；
`Post` 表在 growth 資料庫為 0 筆，Blob 上傳只發生在已不存在的 `soweread-backup` 專案。
因此 `next.config.ts` 已移除 Vercel Blob 圖片網域，往後上傳一律進 R2 `soweread-uploads`。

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
