# 潤讀知識站 So We Read Knowledge

以食品安全、營養科學與飲食標示為核心的知識整理站：每則名詞標明定義、適用範圍與可追溯的來源，並區分已知、推論與仍有爭議的部分。

- 線上網站：<https://knowledge.soweread.com>
- 主站（WordPress）：<https://soweread.com>

## 技術組成

| 項目 | 使用 |
|---|---|
| 框架 | Next.js 16（App Router） |
| 執行環境 | Cloudflare Workers（[OpenNext Cloudflare](https://opennext.js.org/cloudflare)），Worker 名稱 `soweread` |
| 資料庫 | Neon PostgreSQL，Prisma（Rust-free client + `@prisma/adapter-neon`） |
| 快取 | R2 `soweread-opennext-cache`、D1 `soweread-tag-cache`、Durable Object 佇列 |
| 圖片上傳 | R2 `soweread-uploads`（`images.soweread.com`） |
| 部署 | Workers Builds：推到 `main` 自動建置並部署 |
| 排程 | GitHub Actions（成長報告、主站文章索引同步、WordPress 同步） |

同一份程式碼可擔任 primary／growth／backup 三種角色（`SITE_ROLE`）；目前線上只有 growth（知識站）。

> 2026-12-06 起由 Vercel 搬到 Cloudflare Workers。

## 本機開發

```powershell
npm install
npm run dev          # http://127.0.0.1:3000
npm run dev:growth   # 以 growth 角色預覽（內容模組，不需資料庫）
npm run test:backup  # 單元測試
npm run lint
```

在 Workers 執行環境預覽（變數放 `.dev.vars`）：

```powershell
npm run cf:preview
```

## 文件

- [docs/cloudflare-deploy.md](docs/cloudflare-deploy.md)：Cloudflare 部署、環境變數、上線紀錄
- [docs/vercel-deployment-roles.md](docs/vercel-deployment-roles.md)：角色隔離設計（Vercel 操作部分已停用）
- [docs/soweread-seo-geo-growth-plan.md](docs/soweread-seo-geo-growth-plan.md)：SEO／GEO 成長計畫
- [.env.production.example](.env.production.example)：所有環境變數說明
