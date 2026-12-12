# 潤讀知識站 So We Read Knowledge

以食品安全、營養科學與飲食標示為核心的知識整理站：每則名詞標明定義、適用範圍與可追溯的來源，並區分已知、推論與仍有爭議的部分。

- 線上網站：<https://knowledge.soweread.com>
- 主站（Astro 靜態網站）：<https://soweread.com>

## 技術組成

| 項目 | 使用 |
|---|---|
| 框架 | Next.js 16（App Router），`output: "export"` 純靜態輸出 |
| 託管 | Cloudflare Workers 靜態資產，Worker 名稱 `soweread`（請求不執行伺服器程式） |
| 資料庫 | Neon PostgreSQL，Prisma（Rust-free client + `@prisma/adapter-neon`），只在建置時讀取 |
| 部署 | Workers Builds：推到 `main` 自動建置並部署；資料庫內容更新後要重新建置 |
| 排程 | GitHub Actions（成長報告、主站文章索引同步） |

> 2026-12-06 起由 Vercel 搬到 Cloudflare Workers；2026-12-12 起改為純靜態輸出，後台與 `/api/*` 已移除。

## 本機開發

```powershell
npm install
npm run dev          # http://127.0.0.1:3000
npm run dev:growth   # 以 growth 角色預覽（內容模組，不需資料庫）
npm run test:backup  # 單元測試
npm run lint
```

建置靜態網站並用 Workers 本機預覽（建置變數見 [.env.production.example](.env.production.example)）：

```powershell
npm run cf:preview   # npm run build（輸出到 out/）後 wrangler dev
```

## 文件

- [docs/cloudflare-deploy.md](docs/cloudflare-deploy.md)：Cloudflare 部署、環境變數、上線紀錄
- [docs/vercel-deployment-roles.md](docs/vercel-deployment-roles.md)：角色隔離設計（Vercel 操作部分已停用）
- [docs/soweread-seo-geo-growth-plan.md](docs/soweread-seo-geo-growth-plan.md)：SEO／GEO 成長計畫
- [.env.production.example](.env.production.example)：所有環境變數說明
