# english.chparenting.com — 冒險英語 Adventure English

5–12 歲兒童免費美語冒險（Next.js 16 App Router，`output: export` 靜態輸出，部署在 Cloudflare Pages，push main 自動部署）。

## 本機開發

```bash
npm install
npm run dev                    # http://localhost:3000（純前端；/api/* 不存在，登入與雲端同步會失敗但不影響遊玩）
```

要連同登入／進度同步／研究事件一起測（Pages Functions + 本機 D1）：

```bash
cp .dev.vars.example .dev.vars # 填 AUTH_SECRET；要測真 Google 再填 GOOGLE_CLIENT_ID / SECRET
npm run d1:local               # 建本機 D1（.wrangler/state）
npm run pages:dev              # next build + wrangler pages dev out → http://localhost:8788
```

不想在 Google Console 加 localhost redirect URI 的話，另開一個終端跑 `npm run mock-google`，並在 `.dev.vars` 打開三行 `OAUTH_*_URL`（見 `.dev.vars.example`），登入會走本機的假 Google。

測試：`npm test`（node:test：session cookie 簽章、事件欄位驗證）。

## 架構：資料層與登入（2026-12 從 Supabase 搬到 Cloudflare）

| 項目 | 現在 | 以前 |
|---|---|---|
| 孩子進度、研究事件、同意／退出紀錄、下載事件 | Cloudflare D1 `adventure-english`（binding `DB`，schema 在 `migrations/d1/`） | Supabase 專案 lexcvc 的 `ae_*` 表（SQL 留在 `scripts/supabase-ae-*.sql` 對照） |
| 使用者 | D1 `users` 表（id 沿用 Supabase 的 UUID） | Supabase auth.users |
| 登入 | 網站自己接 Google OAuth（PKCE）：`/api/auth/login` → Google → `/api/auth/callback/google`；session 是 HMAC 簽章 cookie `ae_session`（30 天） | Supabase 代接 Google |
| 瀏覽器讀寫資料 | Pages Functions `/api/*`（用 cookie 認人，取代 RLS） | 前端直接打 Supabase + RLS |

重點檔案：

- `functions/api/**`：Pages Functions。`auth/*` 登入四支；`me/*` 需登入（孩子進度、同意紀錄、事件摘要與刪除）；`events`、`public-events`、`withdrawals` 不需登入（事件的 `user_id` 由伺服器從 cookie 決定，退出紀錄刻意不讀 cookie）。
- `functions/_lib/`：`env.ts`（binding 型別）、`auth-server.ts`（session／users upsert）、`http.ts`（回應、cookie、同站檢查）、`validate.ts`（欄位白名單）。
- `src/lib/session.ts`：簽章 cookie 工具，functions 與測試共用。
- `src/lib/api.ts`：前端打 `/api/*` 的小包裝；`src/lib/auth.ts`、`src/lib/analytics.ts` 的合併與重試邏輯不變，只換資料來源。
- `public/sw.js`：Service Worker 不碰 `/api/*`（v4）。
- `scripts/migrate-from-supabase.mjs`：一次性搬遷腳本（匯出 → data.sql → 寫入 D1 → 核對筆數）。
- 研究資料說明：`scripts/研究資料說明.md`、`scripts/資料字典.md`；計畫與設計：`docs/cloudflare-migration-plan.md`。

Secrets（正式用 `wrangler pages secret put`，本機放 `.dev.vars`）：`AUTH_SECRET`、`GOOGLE_CLIENT_ID`、`GOOGLE_CLIENT_SECRET`。

## 切換步驟（Vega 操作）

全部指令在專案根目錄執行。順序很重要：先把 D1 建好、資料灌好、Google 設好，最後才合併 PR 部署。

### 1. 建 D1 並填 database_id

```bash
npx wrangler d1 create adventure-english
```

把輸出的 `database_id` 貼進 `wrangler.jsonc` 的 `"database_id": "REPLACE_WITH_D1_DATABASE_ID"`，然後建表：

```bash
npx wrangler d1 migrations apply adventure-english --remote
```

### 2. 從 Supabase 搬資料（Supabase 只讀，不會改到任何東西）

先把 service key 放進 `.env.local`（gitignore；不要 cat、不要貼到對話）：

```bash
{ grep '^SUPABASE_URL=' ~/mommywisdom-tw/.env; grep '^SUPABASE_SERVICE_ROLE_KEY=' ~/mommywisdom-tw/.env; } >> .env.local
```

匯出並寫進正式 D1（輸出資料夾含 email 等個資，放專案外）：

```bash
node scripts/migrate-from-supabase.mjs ~/ae-migration --apply remote
```

腳本最後會印每張表「Supabase 幾筆 / D1 幾筆」，全部打勾才算成功（`ae_consents`、`ae_withdrawals` 必須完全相等）。想先在本機試：把 `remote` 換成 `local`。

### 3. Google Cloud Console：加授權重新導向 URI

1. 打開 https://console.cloud.google.com/apis/credentials ，選 Supabase 登入目前用的那個專案。
2. 在「OAuth 2.0 用戶端 ID」找到目前這個網站用的用戶端（learn 已經在用同一個；Client ID 可到 Supabase 後台 **Authentication → Providers → Google** 比對，Client Secret 也在那裡可以抄，第 4 步要用）。
3. 點進去 → 「已授權的重新導向 URI」按「新增 URI」，加上：
   `https://english.chparenting.com/api/auth/callback/google`
   （原本的 `https://lexcvcinmphkmavgswgn.supabase.co/auth/v1/callback` 先留著，30 天後再刪。）
4. 儲存。

### 4. 設 Pages secrets

`AUTH_SECRET` 要**新產一把**，不要跟 learn 共用（兩站的 cookie 才不會互相有效）：

```bash
openssl rand -base64 32
```

依序執行（每一個會提示你貼值）：

```bash
npx wrangler pages secret put AUTH_SECRET --project-name english-chparenting
```

```bash
npx wrangler pages secret put GOOGLE_CLIENT_ID --project-name english-chparenting
```

```bash
npx wrangler pages secret put GOOGLE_CLIENT_SECRET --project-name english-chparenting
```

### 5. 切換前再同步一次資料，然後合併 PR

挑冷門時段（例如深夜），先把最後這段時間新增的紀錄補進 D1（可重跑，INSERT OR REPLACE；**只在切換前跑**，切換後 D1 已有新資料，審計表筆數檢查會不過）：

```bash
node scripts/migrate-from-supabase.mjs ~/ae-migration --apply remote
```

確認 `wrangler.jsonc` 的 `database_id` 已填好並 commit 到 PR 分支，再合併 PR 到 main（GitHub Actions 的 `wrangler pages deploy out` 會讀 `wrangler.jsonc` 的 D1 binding，`deploy.yml` 不用改）。

### 6. 上線驗證

- `https://english.chparenting.com/api/auth/me` 回 `{"user":null}`。
- 家長中心按「家長登入」→ Google 選帳號 → 回到家長中心、右上角出現名字；舊孩子與進度都在。
- 完成一課後：`npx wrangler d1 execute adventure-english --remote --command "select count(*) from ae_events"` 數字有增加（要先在家長中心開研究同意）。
- 家長中心關掉同意 → `ae_consents` 多一列 `consented=0`、`ae_withdrawals` 多一列。

**使用者要重新登入一次**：舊的 Supabase session 不再有效，切換後每位家長要再按一次 Google 登入（同一個 Google 帳號，進度會自動接回）。

### 7. 回退

24 小時內出問題：`git revert` 那個合併 commit 再 push，網站回到 Supabase 版。Supabase 切換前完全不動，所以沒有資料風險；這段時間寫進 D1 的新資料用 `npx wrangler d1 export adventure-english --remote --output ~/ae-migration/d1-backup.sql` 留著。

### 8. 之後（上線 30 天後，約 2027-01 中）

- 到 Supabase lexcvc 刪掉本站的 5 張表 `ae_kids`、`ae_progress`、`ae_events`、`ae_consents`、`ae_withdrawals`、6 個 view（`ae_consent_current`、`ae_daily_summary`、`ae_prepost`、`ae_dropoff`、`ae_attrition`、`ae_exit_reasons`）與函式 `ae_kids_touch`、`ae_touch_updated_at`（**只刪這些，lexcvc 還有別站在用**）。
- Google Console 刪掉 Supabase 那條 redirect URI；`.env.local` 的兩行 SUPABASE 變數可刪。
- `~/ae-migration` 是 Supabase 時代的最後備份（含 email），壓縮後放到自己的備份位置再刪本機。
