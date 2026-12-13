-- 冒險英語 english.chparenting.com — D1 (SQLite) schema
-- 對應原 Supabase 專案 lexcvc 的五張 ae_* 表（scripts/supabase-ae-*.sql）+ 新的 users 表 + 下載事件表。
-- 型別約定：
--   UUID / timestamptz → TEXT（timestamptz 一律存 ISO 8601 UTC，例 2026-12-13T08:00:00.000Z）
--   boolean → INTEGER 0/1；jsonb → TEXT（JSON 字串）；numeric → REAL
--   bigserial → INTEGER PRIMARY KEY（搬遷時保留 Supabase 的原 id，新資料自動遞增）

-- 使用者（取代 Supabase auth.users；id 沿用原本的 Supabase UUID，ae_events.user_id 的縱貫追蹤才接得回來）
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT,
  avatar        TEXT,
  google_sub    TEXT UNIQUE,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  last_login_at TEXT
);

-- 孩子進度（一個家長帳號多個孩子，每個孩子一列；data = Progress JSON）
CREATE TABLE IF NOT EXISTS ae_kids (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL DEFAULT '小冒險家',
  avatar     TEXT,
  data       TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS ae_kids_user ON ae_kids(user_id);

-- 舊版單一進度（只讀；第一次 syncKids 時併進第一個孩子，之後不再寫）
CREATE TABLE IF NOT EXISTS ae_progress (
  user_id          TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  kid_name         TEXT,
  avatar           TEXT,
  data             TEXT NOT NULL DEFAULT '{}',
  research_consent INTEGER NOT NULL DEFAULT 0,
  consent_at       TEXT,
  updated_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 研究事件（家長同意後才寫；不含個資，device_id 是隨機值）
CREATE TABLE IF NOT EXISTS ae_events (
  id          INTEGER PRIMARY KEY,
  device_id   TEXT NOT NULL,
  user_id     TEXT REFERENCES users(id) ON DELETE SET NULL,
  ts          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  kind        TEXT NOT NULL,
  level       INTEGER,
  mission     INTEGER,
  step        TEXT,
  item        TEXT,
  correct     INTEGER,
  attempt     INTEGER,
  score       REAL,
  ms          INTEGER,
  meta        TEXT,
  app_version TEXT,
  bucket      TEXT,
  audio_src   TEXT
);
CREATE INDEX IF NOT EXISTS ae_events_device_ts ON ae_events(device_id, ts);
CREATE INDEX IF NOT EXISTS ae_events_user_ts   ON ae_events(user_id, ts);
CREATE INDEX IF NOT EXISTS ae_events_kind_ts   ON ae_events(kind, ts);
CREATE INDEX IF NOT EXISTS ae_events_lesson    ON ae_events(level, mission);
CREATE INDEX IF NOT EXISTS ae_events_version   ON ae_events(app_version);

-- 研究同意稽核紀錄：每次同意／撤回一列（不覆蓋），最新一列即目前狀態
CREATE TABLE IF NOT EXISTS ae_consents (
  id              INTEGER PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  consented       INTEGER NOT NULL,
  consent_version TEXT NOT NULL,
  device_id       TEXT,
  app_version     TEXT,
  created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS ae_consents_user_ts ON ae_consents(user_id, created_at DESC);

-- 退出紀錄（撤回同意時的匿名「墓碑」；刻意不放 device_id / user_id）
CREATE TABLE IF NOT EXISTS ae_withdrawals (
  id           INTEGER PRIMARY KEY,
  ts           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  events_count INTEGER,
  lessons_done INTEGER,
  had_pretest  INTEGER,
  bucket       TEXT,
  app_version  TEXT,
  exit_type    TEXT,
  reason       TEXT,
  comment      TEXT
);

-- 不受研究同意閘門限制的輕量事件（下載素材等，見 docs/downloads-plan.md 第 4 節）。只有 device_id，沒有 user_id。
CREATE TABLE IF NOT EXISTS ae_public_events (
  id        INTEGER PRIMARY KEY,
  device_id TEXT NOT NULL,
  ts        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  kind      TEXT NOT NULL,
  level     INTEGER,
  mission   INTEGER,
  item      TEXT,
  meta      TEXT
);
CREATE INDEX IF NOT EXISTS ae_public_events_kind_ts ON ae_public_events(kind, ts);
CREATE INDEX IF NOT EXISTS ae_public_events_device  ON ae_public_events(device_id, ts);

-- ── 研究用 view（對應原 Supabase 的六個；只有 `wrangler d1 execute` 讀得到，沒有公開端點）──

CREATE VIEW IF NOT EXISTS ae_consent_current AS
  SELECT c.user_id, c.consented, c.consent_version, c.created_at AS decided_at
  FROM ae_consents c
  WHERE c.id = (SELECT id FROM ae_consents WHERE user_id = c.user_id ORDER BY created_at DESC, id DESC LIMIT 1);

CREATE VIEW IF NOT EXISTS ae_daily_summary AS
  SELECT substr(ts, 1, 10) AS day,
         COUNT(DISTINCT device_id) AS active_devices,
         SUM(kind = 'lesson_end') AS lessons_done,
         SUM(kind = 'answer' AND correct = 1) AS correct_answers,
         SUM(kind = 'answer' AND correct = 0) AS wrong_answers,
         ROUND(AVG(CASE WHEN kind = 'lesson_end' THEN ms END) / 1000.0) AS avg_lesson_seconds
  FROM ae_events GROUP BY 1 ORDER BY 1 DESC;

-- 前測／後測：總結列才有 score、沒有 item（逐題列有 item、沒有 score）
CREATE VIEW IF NOT EXISTS ae_prepost AS
  SELECT COALESCE(user_id, device_id) AS subject,
         MAX(CASE WHEN kind = 'pretest'  AND item IS NULL THEN score END) AS pre_score,
         MAX(CASE WHEN kind = 'posttest' AND item IS NULL THEN score END) AS post_score,
         MIN(CASE WHEN kind = 'pretest'  THEN ts END) AS pre_at,
         MAX(CASE WHEN kind = 'posttest' THEN ts END) AS post_at
  FROM ae_events WHERE kind IN ('pretest', 'posttest') GROUP BY 1;

CREATE VIEW IF NOT EXISTS ae_dropoff AS
  SELECT level, mission, step, COUNT(*) AS abandons
  FROM ae_events WHERE kind = 'abandon' GROUP BY 1, 2, 3 ORDER BY abandons DESC;

CREATE VIEW IF NOT EXISTS ae_attrition AS
  SELECT bucket, app_version, exit_type,
         COUNT(*) AS withdrawals,
         ROUND(AVG(events_count)) AS avg_events_at_exit,
         ROUND(AVG(lessons_done), 1) AS avg_lessons_at_exit,
         SUM(had_pretest = 1) AS had_pretest
  FROM ae_withdrawals GROUP BY 1, 2, 3 ORDER BY withdrawals DESC;

CREATE VIEW IF NOT EXISTS ae_exit_reasons AS
  SELECT reason, COUNT(*) AS n, ROUND(AVG(lessons_done), 1) AS avg_lessons_when_quit
  FROM ae_withdrawals WHERE reason IS NOT NULL GROUP BY 1 ORDER BY n DESC;
