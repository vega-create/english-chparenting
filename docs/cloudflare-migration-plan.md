# 冒險英語：Supabase → Cloudflare D1 + Pages Functions 搬遷計畫

> 2026-12-13 階段一（盤點＋計畫，不改程式）。照 `~/Desktop/learn-chparenting` 的做法。
> 看完請直接回「照這個做」或指出要改的地方，再進階段二。
>
> **2026-12-13 Vega 已確認「照這個做」，階段二已實作**（八項待決依本文建議值：D1 `adventure-english`、沿用同一個 OAuth 用戶端、`ae_public_events` 一起建、`CONSENT_VERSION` 不升版；本機登入用 `scripts/mock-google.mjs`）。操作步驟以 README「切換步驟」為準。實作時多發現一件事：`public/sw.js` 的 navigate fallback 會把 `/api/auth/callback/google` 的導向吃掉、回傳快取的首頁，已改成 Service Worker 不碰 `/api/*`（v4）。

---

## 0. 一頁摘要

| 項目 | 現在 | 搬完以後 |
|---|---|---|
| Google 登入 | supabase-js 代接（anon key 寫在前端） | 網站自己接 Google OAuth（PKCE），Pages Functions `functions/api/auth/*`；session 是 HMAC 簽章 cookie `ae_session`（30 天） |
| 孩子進度 `ae_kids`（舊 `ae_progress`） | 前端直接打 Supabase，靠 RLS | `GET/PUT /api/me/kids`、`DELETE /api/me/kids/:id`，用 cookie 認人 |
| 研究事件 `ae_events` | 前端匿名 insert（RLS insert any） | `POST /api/events`（不需登入；`user_id` 由伺服器從 cookie 填，前端不能自填） |
| 同意紀錄 `ae_consents` | 前端 insert 自己的 | `POST /api/me/consents`（需登入） |
| 退出紀錄 `ae_withdrawals` | 前端匿名 insert | `POST /api/withdrawals`（不需登入，刻意不碰 cookie） |
| 資料庫 | Supabase 專案 lexcvc（138 張表共用） | 專屬 D1 `adventure-english`（binding `DB`） |
| 套件 | `@supabase/supabase-js`（8.6 MB node_modules，前端 bundle 多約 40 KB gzip） | 移除，前端只用 `fetch` |

**不會變的**：沒登入也能完整玩（localStorage）；使用者 id 沿用 Supabase 的 UUID，所以 `ae_events.user_id` 的縱貫追蹤不斷；同意／退出的審計軌跡一筆不少地搬過去。
**會變的**：切換後每位家長要**重新按一次 Google 登入**（舊 Supabase session 失效；同一個 Google 帳號，進度自動接回）。

工作量：階段二約 **2.5 個工作天**（見第 8 節）。

---

## 1. learn-chparenting 參考實作：哪些照搬、哪些要改

| learn 的檔案 | 做法 | 冒險英語怎麼用 |
|---|---|---|
| `src/lib/session.ts` | WebCrypto HMAC 簽章 cookie、PKCE 工具、`parseCookies`；不 import Next/Cloudflare | **原樣移植**到 `src/lib/session.ts`，只改常數：`SESSION_COOKIE = "ae_session"`、`OAUTH_COOKIE = "ae_oauth"` |
| `src/lib/auth-server.ts` | 讀 cookie → session；Google profile → `users` 表 upsert（先比 `google_sub` 再比 email） | **邏輯原樣**，但取 D1／secret 的方式改成從 Pages Functions 的 `context.env` 傳入（learn 是從 next-on-pages 的全域 symbol 讀）。放 `functions/_lib/auth-server.ts` |
| `src/lib/db.ts` | 從 `globalThis[Symbol.for("__cloudflare-request-context__")]` 拿 env | **改寫**：靜態輸出沒有這個 symbol。改成 `functions/_lib/env.ts`，型別 `Env = { DB, AUTH_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET }`，每支 function 從 `context.env` 拿 |
| `src/lib/d1-compat.ts` | supabase-js 風格鏈式查詢 → SQL | **不移植**。冒險英語只有 5 張表、約 10 個查詢，直接寫 SQL 比較清楚；但沿用它的「json／bool 欄位轉換」與「UNIQUE 衝突回 23505」的想法。`D1Like` 介面抄過來，避免引入 `@cloudflare/workers-types` 的全域型別跟 DOM lib 打架 |
| `src/app/api/auth/{login,logout,me,callback/google}/route.ts` | Next edge route handler，用 `NextResponse` | **改寫成 Pages Functions**（`functions/api/auth/login.ts` 等）。邏輯逐行相同，只把 `NextResponse.redirect` / `res.cookies.set` 換成原生 `Response` + `Set-Cookie` header。登入後導回的預設頁從 `/dashboard` 改成 `/home`，失敗導回 `/parents?login_error=...` |
| `src/app/api/me/*` | 用 `getSessionUser` 認人後查 D1 | **同樣模式**寫冒險英語自己的 `functions/api/me/*` |
| `src/contexts/AuthContext.tsx` | 登入狀態改為 `GET /api/auth/me`；保留 `user.user_metadata` 形狀 | 冒險英語的 `AuthProvider.tsx` 已經有自己的 `AuthUser` 型別，直接改成打 `/api/auth/me`，不用保留 supabase 形狀 |
| `scripts/migrate-from-supabase.mjs` | PostgREST 分頁匯出 → `data.sql` → `wrangler d1 execute` → 核對筆數 | **改表名與欄位定義**，流程不動。多一條規則：`ae_events.user_id` 對不到 `users` 的列改成 NULL 而不是略過（研究資料一筆都不能丟） |
| `wrangler.toml` | `pages_build_output_dir = ".vercel/output/static"` + D1 binding | 改成 `wrangler.jsonc`，`pages_build_output_dir = "out"`，`compatibility_flags = ["nodejs_compat"]` |
| README「切換步驟」 | 給 Vega 的操作流程 | 照格式寫進本文第 7 節，階段二再搬進 README |
| `tests/*.test.mts`（node:test） | 測 d1-compat、session 簽章 | 冒險英語目前沒有測試腳本。階段二加 `tests/session.test.mts`（簽章／過期／PKCE）與 `tests/progressMerge.test.mts`，`npm test` 用 node:test |

**靜態輸出帶來的三個差異**

1. `next dev` 看不到 Pages Functions。本機驗證要 `npm run build && npx wrangler pages dev out`（每改一次前端要重 build），或 `npx wrangler pages dev --proxy 3000 -- npm run dev`（前端熱更新、API 走 wrangler，推薦日常開發用）。
2. Pages Functions 的 TS 由 wrangler 內建 esbuild 打包，可以 `import` 到 `src/lib/session.ts` 這種不含 React 的檔案；`next build` 的型別檢查也會掃到 `functions/`（tsconfig `include: **/*.ts`），所以 functions 內不能用 Next 專有型別，也要避開 workers-types 全域宣告。
3. `functions/_middleware.ts` 已存在（pages.dev → 正式網域 301）。保留，並加一條：`/api/*` 回應一律 `Cache-Control: no-store`。

---

## 2. 冒險英語現況盤點

### 2.1 Supabase 呼叫點（`src/` 全部 7 個檔案）

| 檔案 | 呼叫 | 用途 | 改接成 |
|---|---|---|---|
| `src/lib/supabase.ts` | `createClient(URL, ANON)` | 唯一的 client；anon key 寫死 | **刪除** |
| `src/lib/auth.ts` | `auth.getUser()`、`auth.signInWithOAuth({provider:'google'})`、`auth.signOut()` | 登入／登出 | `signIn` → `location.href = '/api/auth/login?next=...'`；`signOut` → `POST /api/auth/logout` |
| 同上 `syncKids()` | `from('ae_kids').select().eq('user_id')`、`from('ae_progress').select().maybeSingle()`、`from('ae_kids').upsert([...], {onConflict:'id'})` | 登入時本機×雲端合併 | `GET /api/me/kids`（回 kids ＋ 第一次用到的 `legacy`）、`PUT /api/me/kids`（整批 upsert） |
| 同上 `pushProgress()` | `from('ae_kids').upsert(one)` | 每次存檔上雲 | `PUT /api/me/kids`（單筆） |
| 同上 `deleteKidCloud()` | `from('ae_kids').delete().eq('user_id').eq('id')` | 刪孩子 | `DELETE /api/me/kids/:id` |
| `src/components/AuthProvider.tsx` | `auth.getSession()`、`auth.onAuthStateChange()` | 登入狀態來源 | 載入時 `GET /api/auth/me`；OAuth 導回後頁面重新載入，自然會再打一次。`SIGNED_IN` 事件改成「導回的 URL 帶 `?signed_in=1`」判斷，觸發 `syncKids` + `syncConsentToCloud` 後把參數拿掉 |
| `src/lib/analytics.ts` | `from('ae_events').insert(batch)` | 研究事件批次送出（需本機同意） | `POST /api/events`（body 是陣列，不需登入） |
| 同上 `setConsent()`／`recordConsent()`／`syncConsentToCloud()` | `auth.getUser()` + `from('ae_consents').insert()` | 同意／撤回審計軌跡 | `POST /api/me/consents`（需登入；沒登入回 401，前端照舊只存本機） |
| 同上 `exitContext()` | `from('ae_events').select('kind').eq('user_id')` | 退出前抓狀態（事件數、完成課數、有無前測） | `GET /api/me/events/summary` |
| 同上 `deleteMyResearchData()` | `from('ae_events').delete().eq('user_id')` + `recordConsent(false)` | 家長撤回並刪資料 | `DELETE /api/me/events`（伺服器端一個 batch：刪事件 ＋ 寫 `consented=false` 那筆，兩者一起成功或一起失敗，比現在前端分兩步更乾淨） |
| `src/components/ExitSurvey.tsx` | `from('ae_withdrawals').insert()` | 退出問卷（匿名墓碑） | `POST /api/withdrawals`（不需登入；伺服器**不讀 cookie**，維持「這張表沒有任何身分欄位」） |
| `src/app/privacy/page.tsx` | 文字：「登入與進度資料存在 Supabase」 | 隱私頁第五節 | 改成 Cloudflare D1 |

間接受影響但**不用改**：`AuthButton`、`LoginNudge`、`ConsentGate`、`SyncStatus`、`CabinClient`、`MissionComplete`（只用 `useAuth()` 的 `user / loading / signIn / logout`，介面不變）；`ResearchConsent.tsx`（只用 analytics 的函式，簽名不變）；10 個呼叫 `track()` 的檔案；`kids.ts`、`progressMerge.ts`、`missionProgress.ts`（純本機）。

### 2.2 五張 `ae_*` 表（Supabase 現況，來自 `scripts/supabase-ae-*.sql`）

| 表 | 主鍵 | 欄位 | RLS | 備註 |
|---|---|---|---|---|
| `ae_kids` | `id uuid`（前端產生） | `user_id uuid FK auth.users`, `name text`, `avatar text`, `data jsonb`, `created_at`, `updated_at`（trigger） | select/insert/update/delete 都 `auth.uid() = user_id` | 一孩子一列，`data` = Progress JSON |
| `ae_progress`（舊） | `user_id uuid` | `kid_name`, `avatar`, `data jsonb`, `research_consent bool`, `consent_at`, `updated_at` | select/insert/update/delete own | 只讀不寫；第一次 `syncKids` 時併進第一個孩子 |
| `ae_events` | `id bigserial` | `device_id text NOT NULL`, `user_id uuid FK (on delete set null)`, `ts timestamptz`, `kind`, `level int`, `mission int`, `step`, `item`, `correct bool`, `attempt int`, `score numeric`, `ms int`, `meta jsonb`, `app_version`, `bucket`, `audio_src` | insert `with check (true)`；select own；delete own | 研究主資料，最大的一張 |
| `ae_consents` | `id bigserial` | `user_id uuid FK NOT NULL`, `consented bool`, `consent_version text`, `device_id`, `app_version`, `created_at` | insert own；select own | IRB 審計軌跡，每次開／關一列 |
| `ae_withdrawals` | `id bigserial` | `ts`, `events_count int`, `lessons_done int`, `had_pretest bool`, `bucket`, `app_version`, `exit_type`, `reason`, `comment` | insert any；**無** select policy | 刻意不含任何身分欄位 |

五個 view（`ae_daily_summary`、`ae_prepost`、`ae_dropoff`、`ae_attrition`、`ae_exit_reasons`）只有研究者用 service key 讀，前端不用。D1 支援 view，階段二照建（SQLite 語法改寫，`filter (where …)` 改 `sum(case when …)`），之後 `wrangler d1 execute --command "select * from ae_prepost"` 就能看。

### 2.3 安全邊界的對照

Supabase 時代靠 RLS，搬過去後靠「每支 API 自己檢查」。這張表是階段二 code review 的清單：

| 原 RLS | 新 API 的檢查 |
|---|---|
| `ae_kids`：只能動 `auth.uid() = user_id` | `/api/me/kids*` 一律先 `getSessionUser`，沒 session 回 401；所有 SQL 的 `user_id` 都用 session 的 id，**不接受 body 裡的 user_id** |
| `ae_events` insert any | `POST /api/events` 不需登入，但 `user_id` 由伺服器從 cookie 決定（有就填、沒有就 NULL），body 裡的 `user_id` 忽略；`device_id` 必須是 UUID 格式；一次最多 50 筆；每筆欄位白名單＋長度上限（`meta` ≤ 2 KB） |
| `ae_events` select/delete own | `GET /api/me/events/summary`、`DELETE /api/me/events` 需登入，只動 session id 的列 |
| `ae_consents` insert own | `POST /api/me/consents` 需登入；`user_id` = session id |
| `ae_withdrawals` insert any、無 select | `POST /api/withdrawals` 不需登入、不讀 cookie、欄位白名單、`comment ≤ 300`；沒有任何讀取端點 |
| view 用 service key 才讀得到 | D1 沒有公開端點，view 只有 `wrangler d1 execute` 讀得到 |

---

## 3. D1 schema：`migrations/d1/0001_init.sql`

型別約定沿用 learn：UUID／timestamptz → TEXT（ISO 8601 UTC）、boolean → INTEGER 0/1、jsonb → TEXT、numeric → REAL、bigserial → INTEGER PRIMARY KEY（**保留 Supabase 原本的 id**，搬遷可重跑）。

```sql
-- 使用者（取代 auth.users；id 沿用 Supabase UUID，ae_events.user_id 才接得回）
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT,
  avatar        TEXT,
  google_sub    TEXT UNIQUE,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_login_at TEXT
);

-- 孩子進度（一孩子一列）
CREATE TABLE IF NOT EXISTS ae_kids (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL DEFAULT '小冒險家',
  avatar     TEXT,
  data       TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS ae_kids_user ON ae_kids(user_id);

-- 舊版單一進度（只讀；第一次 syncKids 併進第一個孩子後不再寫）
CREATE TABLE IF NOT EXISTS ae_progress (
  user_id          TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  kid_name         TEXT,
  avatar           TEXT,
  data             TEXT NOT NULL DEFAULT '{}',
  research_consent INTEGER NOT NULL DEFAULT 0,
  consent_at       TEXT,
  updated_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- 研究事件
CREATE TABLE IF NOT EXISTS ae_events (
  id          INTEGER PRIMARY KEY,                 -- 沿用 Supabase bigserial；新資料自動遞增
  device_id   TEXT NOT NULL,
  user_id     TEXT REFERENCES users(id) ON DELETE SET NULL,
  ts          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  kind        TEXT NOT NULL,
  level       INTEGER, mission INTEGER, step TEXT, item TEXT,
  correct     INTEGER, attempt INTEGER, score REAL, ms INTEGER,
  meta        TEXT,
  app_version TEXT, bucket TEXT, audio_src TEXT
);
CREATE INDEX IF NOT EXISTS ae_events_device_ts ON ae_events(device_id, ts);
CREATE INDEX IF NOT EXISTS ae_events_user_ts   ON ae_events(user_id, ts);
CREATE INDEX IF NOT EXISTS ae_events_kind_ts   ON ae_events(kind, ts);
CREATE INDEX IF NOT EXISTS ae_events_lesson    ON ae_events(level, mission);
CREATE INDEX IF NOT EXISTS ae_events_version   ON ae_events(app_version);

-- 同意審計軌跡（每次開／關一列，不覆蓋）
CREATE TABLE IF NOT EXISTS ae_consents (
  id              INTEGER PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  consented       INTEGER NOT NULL,
  consent_version TEXT NOT NULL,
  device_id       TEXT, app_version TEXT,
  created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS ae_consents_user_ts ON ae_consents(user_id, created_at DESC);

-- 退出紀錄（匿名墓碑；刻意沒有 device_id / user_id）
CREATE TABLE IF NOT EXISTS ae_withdrawals (
  id           INTEGER PRIMARY KEY,
  ts           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  events_count INTEGER, lessons_done INTEGER, had_pretest INTEGER,
  bucket TEXT, app_version TEXT, exit_type TEXT, reason TEXT, comment TEXT
);

-- 研究用 view（對應原本五個；只有 wrangler d1 execute 讀得到）
CREATE VIEW IF NOT EXISTS ae_consent_current AS
  SELECT user_id, consented, consent_version, created_at AS decided_at FROM ae_consents c
  WHERE created_at = (SELECT MAX(created_at) FROM ae_consents WHERE user_id = c.user_id);
-- ae_daily_summary / ae_prepost / ae_dropoff / ae_attrition / ae_exit_reasons 階段二照原 SQL 改寫
```

`ae_consents.user_id ON DELETE CASCADE` 跟 Supabase 一致，但實務上我們**不會刪 users 列**（沒有任何 API 刪使用者），審計軌跡不會因此消失。若之後要做「刪帳號」功能，要先討論同意紀錄的去識別化保留方式，不在這次範圍。

---

## 4. Pages Functions API 清單

路徑 → 檔案。共用程式放 `functions/_lib/`（底線開頭不會變成路由）：`env.ts`（型別＋取 secret）、`auth-server.ts`（session／users upsert）、`http.ts`（`json()`、`redirect()`、`setCookie()`、錯誤回應）、`validate.ts`（事件欄位白名單）。`session.ts` 放 `src/lib/`，functions 用相對路徑 import，node:test 也測得到。

| 路徑 | 檔案 | Session | 做什麼 |
|---|---|---|---|
| `GET /api/auth/login?next=/home` | `functions/api/auth/login.ts` | 不需 | 產 state + PKCE，存簽章 cookie `ae_oauth`（10 分鐘，`Path=/api/auth`），302 到 Google，`prompt=select_account` |
| `GET /api/auth/callback/google` | `functions/api/auth/callback/google.ts` | 不需 | 驗 state → 換 token → userinfo → `users` upsert → 發 `ae_session`（HttpOnly, Secure, SameSite=Lax, Path=/, 30 天）→ 302 到 `next` 並加 `?signed_in=1`。任何失敗 302 到 `/parents?login_error=<code>` |
| `GET /api/auth/me` | `functions/api/auth/me.ts` | 讀 | `{ user: {id,email,name,avatar} \| null }`，`no-store` |
| `POST /api/auth/logout` | `functions/api/auth/logout.ts` | 不需 | 清 cookie |
| `GET /api/me/kids` | `functions/api/me/kids.ts` | **必須** | `{ kids: [...], legacy: {kid_name, avatar, data} \| null }`。`legacy` 只在 kids 為空時查 `ae_progress` |
| `PUT /api/me/kids` | 同上 | **必須** | body `{ kids: [{id,name,avatar,data}] }`，1–20 筆，`id` 必須是 UUID，`data` ≤ 64 KB；D1 batch upsert，`user_id` = session id，`updated_at` = now |
| `DELETE /api/me/kids/:id` | `functions/api/me/kids/[id].ts` | **必須** | `DELETE … WHERE id=? AND user_id=?` |
| `POST /api/events` | `functions/api/events.ts` | 讀（有就填 user_id） | body 陣列 ≤ 50 筆；欄位白名單；`kind` 限 `EventKind` 列舉；D1 batch insert。回 `{ inserted }` |
| `GET /api/me/events/summary` | `functions/api/me/events/summary.ts` | **必須** | `{ events_count, lessons_done, had_pretest }` 一條 SQL 算完 |
| `DELETE /api/me/events` | `functions/api/me/events/index.ts` | **必須** | batch：`DELETE FROM ae_events WHERE user_id=?` ＋ `INSERT ae_consents (consented=0, consent_version, device_id, app_version)`（body 帶 `device_id`、`app_version`） |
| `POST /api/me/consents` | `functions/api/me/consents.ts` | **必須** | body `{ consented, consent_version, device_id, app_version }` |
| `POST /api/withdrawals` | `functions/api/withdrawals.ts` | **不讀** | 欄位白名單；`exit_type ∈ {consent_off, delete}`；`reason` 限 8 個固定 key；`comment ≤ 300` |

所有 `/api/*` 回應：`Cache-Control: no-store`；只接受同站請求（檢查 `Origin`／`Sec-Fetch-Site` 為 same-origin 或缺省，擋掉別站用使用者 cookie 打寫入端點的 CSRF）。

---

## 5. 前端 `src/lib/` 改接方式

- **新檔 `src/lib/api.ts`**：一支 `api<T>(path, init)` 包 `fetch`，`credentials: 'same-origin'`，非 2xx 丟 `ApiError(status, message)`，回傳形狀跟現在 `{ data, error }` 的用法對齊，讓 `auth.ts`／`analytics.ts` 裡的錯誤處理（`markSyncFailed`、放回佇列）幾乎不用動。
- **`src/lib/auth.ts`**：`getUser` → `GET /api/auth/me`；`signInWithGoogle(redirectPath)` → `window.location.href = '/api/auth/login?next=' + encodeURIComponent(to)`；`signOut` → `POST /api/auth/logout`。`syncKids`／`pushProgress`／`deleteKidCloud`／`retryPending*` 的合併邏輯、待重試旗標、localStorage key **全部不動**，只換資料來源那幾行。
- **`src/components/AuthProvider.tsx`**：移除 `onAuthStateChange`；載入時打 `/api/auth/me`，若 URL 有 `signed_in=1` 就當 `SIGNED_IN`（跑 `syncKids` → `retryPendingSync`、`syncConsentToCloud`），然後 `history.replaceState` 拿掉參數。`useAuth()` 介面不變。
- **`src/lib/analytics.ts`**：`flush()` 改 `POST /api/events`；`recordConsent` 改 `POST /api/me/consents`（401 → 回 false，行為同現在的「沒登入只存本機」）；`exitContext` 改 `GET /api/me/events/summary`；`deleteMyResearchData` 改 `DELETE /api/me/events`。`track()`、`hasConsent()`、佇列、`pagehide` 補送全部不動。
- **`src/components/ExitSurvey.tsx`**：`supa().from('ae_withdrawals').insert(...)` → `POST /api/withdrawals`。
- **刪除** `src/lib/supabase.ts`、`package.json` 的 `@supabase/supabase-js`。
- **`src/app/privacy/page.tsx`** 第五節改成：「登入與進度資料存在 Cloudflare D1（資料庫服務），連線全程加密。音檔存在 Cloudflare R2。網站本身由 Cloudflare Pages 提供。這些服務可能位於台灣境外。」
- 研究文件同步改：`scripts/研究資料說明.md`「資料在哪」、`scripts/資料字典.md` 開頭與「join auth.users」改成 D1 `users`；`scripts/supabase-ae-*.sql` 留著當對照，檔頭加一行「已搬到 D1，見 migrations/d1/」。

---

## 6. 資料搬遷：`scripts/migrate-from-supabase.mjs`

沿用 learn 的腳本，改這些：

- `DB_NAME = "adventure-english"`；`TABLES` 換成 `ae_kids`、`ae_progress`、`ae_events`、`ae_consents`、`ae_withdrawals`（欄位如第 3 節）；`TS_COLS` 加 `ts`、`consent_at`；`BOOL_COLS` = `correct`、`consented`、`research_consent`、`had_pretest`；`JSON_COLS` = `data`、`meta`。
- `users` 來源：Supabase `auth.users`（admin API），**只挑被 `ae_kids`／`ae_progress`／`ae_events`／`ae_consents` 任一表引用到的 id**（其他站的使用者不搬，資料最小化）。
- 孤兒處理：`ae_kids`／`ae_progress`／`ae_consents` 的 `user_id` 對不到 users → 警告並略過（理論上不會發生，因為 users 就是從這些表反推的）；`ae_events` 的 `user_id` 對不到 → **改 NULL 保留整列**，警告列數。
- `INSERT OR REPLACE` ＋ 保留原 id → 可重跑，切換前再跑一次補差額。
- 核對筆數照舊；另外加一條：`ae_consents`／`ae_withdrawals` **必須完全相等**（不接受 D1 比較多），因為審計軌跡一筆不多一筆不少才算對。

匯出資料夾（含 email）放專案外：`~/ae-migration`。切換完成、30 天觀察期過後，這個資料夾就是 Supabase 時代的最後備份，建議壓縮後放到 Vega 自己的備份位置再刪本機。

---

## 7. 切換順序、回退、Vega 要做的事

### 7.1 Vega 要做的事（順序很重要）

**A. 建 D1、填 id**（階段二程式寫好後）
```bash
npx wrangler d1 create adventure-english
```
把 `database_id` 貼進 `wrangler.jsonc`，然後：
```bash
npx wrangler d1 migrations apply adventure-english --remote
```

**B. 第一次搬資料**（Supabase 只讀）
```bash
{ grep '^SUPABASE_URL=' ~/mommywisdom-tw/.env; grep '^SUPABASE_SERVICE_ROLE_KEY=' ~/mommywisdom-tw/.env; } >> .env.local
```
```bash
node scripts/migrate-from-supabase.mjs ~/ae-migration --apply remote
```
每張表都要打勾。

**C. Google Cloud Console**：同一個 OAuth 用戶端（learn 已經在用的那個，Supabase 後台 Authentication → Providers → Google 可比對 Client ID），「已授權的重新導向 URI」新增
`https://english.chparenting.com/api/auth/callback/google`
（本機測真實登入再加 `http://localhost:8788/api/auth/callback/google`。Supabase 那條先留著。）

**D. Pages secrets**（`AUTH_SECRET` 要**新產一把**，不要跟 learn 共用，兩站 cookie 才不會互相有效）
```bash
openssl rand -base64 32
```
```bash
npx wrangler pages secret put AUTH_SECRET --project-name english-chparenting
```
```bash
npx wrangler pages secret put GOOGLE_CLIENT_ID --project-name english-chparenting
```
```bash
npx wrangler pages secret put GOOGLE_CLIENT_SECRET --project-name english-chparenting
```

**E. 切換**（挑冷門時段）：再跑一次 B 的搬遷補差額 → 合併 PR 到 main → GitHub Actions 部署（`deploy.yml` 不用改，`wrangler pages deploy out` 會讀 `wrangler.jsonc` 的 D1 binding）。

**F. 上線驗證**：`/api/auth/me` 回 `{user:null}`；家長中心按登入 → 選帳號 → 回到原頁、右上角有名字；舊孩子與進度都在；完成一課 → `wrangler d1 execute adventure-english --remote --command "select count(*) from ae_events"` 數字有增加；關掉同意 → `ae_consents` 多一列、`ae_withdrawals` 多一列。

**G. 30 天後**：Supabase lexcvc 刪 `ae_kids`、`ae_progress`、`ae_events`、`ae_consents`、`ae_withdrawals` 五張表與五個 view、兩個 trigger function（**只刪 ae_ 開頭的，lexcvc 還有別站在用**）；Google Console 刪 Supabase 那條 redirect URI；`.env.local` 兩行可刪。

### 7.2 回退

- 切換後 24 小時內出問題：`git revert` 合併 commit 再 push，網站回到 Supabase 版；期間寫進 D1 的新進度／事件用 `wrangler d1 export` 匯出留著，待修好再切回來（D1 的資料不會丟，Supabase 那邊這段時間少的只是幾小時的新資料）。
- 切換前 Supabase 完全不動，所以任何時候回退都沒有資料風險。

---

## 8. 工作量預估（階段二）

| 工作 | 估 |
|---|---|
| `wrangler.jsonc`、`migrations/d1/0001_init.sql`（含五個 view 改寫）、`functions/_lib/*`、`src/lib/session.ts` 移植、node:test | 0.5 天 |
| `functions/api/auth/*` 四支 ＋ 本機用假 Google 走通（或真 Google 加 localhost redirect URI） | 0.5 天 |
| `functions/api/me/*`、`/api/events`、`/api/withdrawals` 七支 ＋ 輸入驗證 | 0.5 天 |
| 前端改接（`api.ts`、`auth.ts`、`AuthProvider`、`analytics.ts`、`ExitSurvey`）、移除 supabase-js、隱私頁與研究文件 | 0.5 天 |
| 搬遷腳本改寫、本機 D1 灌資料、`wrangler pages dev out` 驗三條路、README 切換步驟、PR | 0.5 天 |
| **合計** | **約 2.5 天** |

---

## 9. 待 Vega 決定

1. **D1 名稱** `adventure-english`，與 learn 的 D1 **分開**（不共用）。OK？
2. **Google OAuth 用戶端**：沿用 Supabase／learn 那一個（只加一條 redirect URI，同意畫面長一樣），還是另開一個？建議沿用。
3. **切換後所有家長要重新登入一次**（同 Google 帳號，進度自動接回）。可接受？要不要在家長中心放一行公告「系統升級，請重新登入」？
4. **本機測登入**要在 Google Console 加 `http://localhost:8788/...` 這條 URI；若不想加，階段二我用假的 Google 端點走通流程，真登入只在正式站驗。選哪個？
5. **`ae_public_events`**（`docs/downloads-plan.md` 第 4 節、不受同意閘門限制的下載事件）：這次先把表和 `POST /api/public-events` 一起建好（多 0.25 天），還是等下載功能那個 PR 再做？建議一起建，省得之後再開 migration。
6. **Supabase 五張表的刪除時間**：上線 30 天後（約 2027-01 中）。要不要我在 README 寫死日期？
7. **匯出備份位置** `~/ae-migration`（含 email，不進 git）。OK？
8. **IRB 文件**：隱私頁改字＝同意書「資料放在哪」實質變動？若是，`CONSENT_VERSION` 要從 `2026-08` 升到 `2026-12`，之後新同意會記新版本。我的看法：儲存服務商換了但收集範圍、用途、保存期限都沒變，**不升版**，隱私頁改字即可。你決定。

確認後回我「照這個做」（或列出要改的點），我就進階段二。
