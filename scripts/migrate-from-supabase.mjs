#!/usr/bin/env node
/**
 * 把冒險英語的資料從 Supabase（專案 lexcvc，多站共用，**只讀**）搬到 Cloudflare D1 `adventure-english`。
 * 沿用 learn-chparenting 的腳本，改表名與欄位。
 *
 *   node scripts/migrate-from-supabase.mjs <輸出資料夾> [--apply local|remote] [--skip-export]
 *
 *   <輸出資料夾>   含個資（email、auth users），請放專案外，例如 ~/ae-migration（不進 git）
 *   --apply local  寫進本機 D1（.wrangler/state，供 wrangler pages dev）
 *   --apply remote 寫進正式 D1，之後自動核對每張表筆數
 *   --skip-export  不重抓 Supabase，用資料夾裡已有的 *.json 重新產 data.sql
 *
 * 需要 .env.local（gitignore）裡的 SUPABASE_URL、SUPABASE_SERVICE_ROLE_KEY（只讀，不印出）。
 * 流程：PostgREST 分頁匯出 5 張 ae_* 表 + auth.users（admin API）→ data.sql（INSERT OR REPLACE，保留原 id，可重跑）
 *       → wrangler d1 execute → 核對筆數。
 *
 * 研究資料的兩條鐵律：
 *   - ae_events 的 user_id 對不到 users 時改 NULL、整列保留（一筆都不能丟）
 *   - ae_consents / ae_withdrawals 筆數必須與 Supabase **完全相等**（審計軌跡不多不少）
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { spawnSync } from "node:child_process";

// ── 參數 ───────────────────────────────────────────────
const args = process.argv.slice(2);
const outDir = args.find((a) => !a.startsWith("--"));
const applyIdx = args.indexOf("--apply");
const applyTarget = applyIdx >= 0 ? args[applyIdx + 1] : null;
const skipExport = args.includes("--skip-export");
if (!outDir || (applyIdx >= 0 && !["local", "remote"].includes(applyTarget))) {
  console.error("用法：node scripts/migrate-from-supabase.mjs <輸出資料夾> [--apply local|remote] [--skip-export]");
  process.exit(2);
}
const OUT = resolve(outDir);
mkdirSync(OUT, { recursive: true });
const DB_NAME = "adventure-english";
const PAGE = 1000;

// ── 表定義（D1 欄位；Supabase 多出的欄位會警告並略過）──────
const TABLES = [
  { name: "ae_kids", order: "id", cols: ["id", "user_id", "name", "avatar", "data", "created_at", "updated_at"], userFk: "required" },
  { name: "ae_progress", order: "user_id", cols: ["user_id", "kid_name", "avatar", "data", "research_consent", "consent_at", "updated_at"], userFk: "required" },
  { name: "ae_events", order: "id", cols: ["id", "device_id", "user_id", "ts", "kind", "level", "mission", "step", "item", "correct", "attempt", "score", "ms", "meta", "app_version", "bucket", "audio_src"], userFk: "nullable" },
  { name: "ae_consents", order: "id", cols: ["id", "user_id", "consented", "consent_version", "device_id", "app_version", "created_at"], userFk: "required", exact: true },
  { name: "ae_withdrawals", order: "id", cols: ["id", "ts", "events_count", "lessons_done", "had_pretest", "bucket", "app_version", "exit_type", "reason", "comment"], exact: true },
];
const USERS_COLS = ["id", "email", "name", "avatar", "google_sub", "created_at", "last_login_at"];
const TS_COLS = new Set(["created_at", "last_login_at", "updated_at", "ts", "consent_at"]);
const JSON_COLS = new Set(["data", "meta"]);
const BOOL_COLS = new Set(["correct", "consented", "research_consent", "had_pretest"]);

// ── 讀 .env.local（不印任何值）────────────────────────────
function loadEnv() {
  const env = { ...process.env };
  const p = resolve(".env.local");
  if (existsSync(p)) {
    for (const line of readFileSync(p, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !(m[1] in env)) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
  return env;
}

// ── Supabase 匯出 ──────────────────────────────────────
async function exportAll() {
  const env = loadEnv();
  const url = (env.SUPABASE_URL || "").replace(/\/$/, "");
  const key = env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !key) {
    console.error("缺 SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY。請先執行（不會印出內容）：");
    console.error("  { grep '^SUPABASE_URL=' ~/mommywisdom-tw/.env; grep '^SUPABASE_SERVICE_ROLE_KEY=' ~/mommywisdom-tw/.env; } >> .env.local");
    process.exit(2);
  }
  const headers = { apikey: key, Authorization: `Bearer ${key}` };
  const counts = {};

  for (const t of TABLES) {
    const rows = [];
    for (let from = 0; ; from += PAGE) {
      const res = await fetch(`${url}/rest/v1/${t.name}?select=*&order=${t.order}`, {
        headers: { ...headers, Range: `${from}-${from + PAGE - 1}`, Prefer: "count=exact" },
      });
      if (!res.ok && res.status !== 416) throw new Error(`${t.name} 匯出失敗 HTTP ${res.status}`);
      const page = res.status === 416 ? [] : await res.json();
      rows.push(...page);
      if (page.length < PAGE) break;
    }
    writeFileSync(join(OUT, `${t.name}.json`), JSON.stringify(rows, null, 1));
    counts[t.name] = rows.length;
    console.log(`- ${t.name}: ${rows.length} 筆`);
  }

  // auth.users（GoTrue admin API）；含其他站的使用者，稍後只挑被 ae_* 表引用到的
  const users = [];
  for (let page = 1; ; page++) {
    const res = await fetch(`${url}/auth/v1/admin/users?page=${page}&per_page=${PAGE}`, { headers });
    if (!res.ok) throw new Error(`auth users 匯出失敗 HTTP ${res.status}`);
    const j = await res.json();
    const list = j.users ?? [];
    users.push(...list);
    if (list.length < PAGE) break;
  }
  writeFileSync(join(OUT, "auth_users.json"), JSON.stringify(users, null, 1));
  counts.auth_users = users.length;
  console.log(`- auth.users: ${users.length} 筆（含其他站的使用者，稍後只挑被 ae_* 表引用到的）`);
  writeFileSync(join(OUT, "manifest.json"), JSON.stringify({ exportedAt: new Date().toISOString(), counts }, null, 2));
}

// ── 轉成 D1 的 users 列（只挑被引用到的；資料最小化）────────
function buildUsers(authUsers, referencedIds) {
  const out = [];
  let skipped = 0;
  for (const u of authUsers) {
    if (!referencedIds.has(u.id)) { skipped++; continue; }
    const identities = u.identities ?? [];
    const google = identities.find((i) => i.provider === "google");
    const md = u.user_metadata ?? {};
    out.push({
      id: u.id,
      email: (u.email || google?.identity_data?.email || "").toLowerCase(),
      name: md.full_name || md.name || google?.identity_data?.full_name || google?.identity_data?.name || null,
      avatar: md.avatar_url || md.picture || google?.identity_data?.avatar_url || google?.identity_data?.picture || null,
      google_sub: google?.identity_data?.sub || google?.id || null,
      created_at: u.created_at,
      last_login_at: u.last_sign_in_at || null,
    });
  }
  const noEmail = out.filter((u) => !u.email).length;
  if (noEmail) console.warn(`! ${noEmail} 位使用者沒有 email，會略過（users.email NOT NULL）`);
  return { users: out.filter((u) => u.email), skipped };
}

// ── SQL 產生 ───────────────────────────────────────────
function lit(col, v) {
  if (v === null || v === undefined) return "NULL";
  if (TS_COLS.has(col)) { const d = new Date(v); return isNaN(d) ? "NULL" : `'${d.toISOString()}'`; }
  if (BOOL_COLS.has(col)) return v ? "1" : "0";
  if (JSON_COLS.has(col)) return `'${(typeof v === "string" ? v : JSON.stringify(v)).replace(/'/g, "''")}'`;
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "NULL";
  if (typeof v === "boolean") return v ? "1" : "0";
  if (typeof v === "object") return `'${JSON.stringify(v).replace(/'/g, "''")}'`;
  return `'${String(v).replace(/'/g, "''")}'`;
}
function insertSql(table, cols, row) {
  const present = cols.filter((c) => row[c] !== undefined);
  return `INSERT OR REPLACE INTO ${table} (${present.join(", ")}) VALUES (${present.map((c) => lit(c, row[c])).join(", ")});`;
}

function buildSql() {
  const read = (n) => (existsSync(join(OUT, `${n}.json`)) ? JSON.parse(readFileSync(join(OUT, `${n}.json`), "utf8")) : null);
  const data = Object.fromEntries(TABLES.map((t) => [t.name, read(t.name)]));
  const authUsers = read("auth_users") ?? [];

  const referencedIds = new Set();
  for (const t of TABLES) if (t.userFk) for (const r of data[t.name] ?? []) if (r.user_id) referencedIds.add(r.user_id);
  const { users, skipped } = buildUsers(authUsers, referencedIds);
  const userIds = new Set(users.map((u) => u.id));

  const lines = ["-- generated by scripts/migrate-from-supabase.mjs at " + new Date().toISOString(), "PRAGMA defer_foreign_keys = ON;"];
  const expected = { users: { want: users.length } };
  for (const u of users) lines.push(insertSql("users", USERS_COLS, u));
  console.log(`- users: ${users.length} 筆要匯入（略過非本站使用者 ${skipped} 位）`);

  for (const t of TABLES) {
    const rows = data[t.name];
    if (!rows) { console.log(`- ${t.name}: 沒有匯出檔，略過`); continue; }
    const extra = new Set();
    let orphans = 0, nulled = 0, dup = 0;
    const seen = new Set();
    for (const r0 of rows) {
      const r = { ...r0 };
      for (const k of Object.keys(r)) if (!t.cols.includes(k)) extra.add(k);
      if (t.userFk && r.user_id && !userIds.has(r.user_id)) {
        if (t.userFk === "required") { orphans++; continue; }
        r.user_id = null; nulled++;            // ae_events：保留整列
      }
      const key = t.order.split(",").map((c) => r[c]).join("|");
      if (seen.has(key)) dup++;
      seen.add(key);
      lines.push(insertSql(t.name, t.cols, r));
    }
    expected[t.name] = { want: seen.size, exact: !!t.exact };
    if (extra.size) console.warn(`! ${t.name}: Supabase 多出欄位 ${[...extra].join(", ")}（未搬）`);
    if (orphans) console.warn(`! ${t.name}: ${orphans} 筆的 user_id 不在 users 裡，略過`);
    if (nulled) console.warn(`! ${t.name}: ${nulled} 筆的 user_id 不在 users 裡，改 NULL 保留`);
    if (dup) console.warn(`! ${t.name}: ${dup} 筆主鍵重複，INSERT OR REPLACE 後只會留最後一筆`);
    console.log(`- ${t.name}: ${rows.length} 筆 → 預期 D1 ${seen.size} 筆`);
  }
  const sqlPath = join(OUT, "data.sql");
  writeFileSync(sqlPath, lines.join("\n") + "\n");
  writeFileSync(join(OUT, "expected-counts.json"), JSON.stringify(expected, null, 2));
  console.log(`→ ${sqlPath}（${lines.length - 2} 筆 INSERT）`);
  return { sqlPath, expected };
}

// ── 套進 D1 並核對 ──────────────────────────────────────
function wrangler(argv) {
  const r = spawnSync("npx", ["wrangler", ...argv], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  if (r.status !== 0) throw new Error(`wrangler ${argv.slice(0, 3).join(" ")} 失敗：\n${(r.stderr || r.stdout).slice(-800)}`);
  return r.stdout;
}
function apply(sqlPath, expected, target) {
  const flag = target === "remote" ? "--remote" : "--local";
  console.log(`\n寫入 D1 ${DB_NAME}（${target}）...`);
  wrangler(["d1", "execute", DB_NAME, flag, "--file", sqlPath, "--yes"]);
  console.log("核對筆數：");
  let bad = 0;
  for (const [table, { want, exact }] of Object.entries(expected)) {
    const out = wrangler(["d1", "execute", DB_NAME, flag, "--json", "--command", `SELECT COUNT(*) AS n FROM ${table}`]);
    const m = out.match(/\[\s*\{[\s\S]*\]\s*$/);
    const got = m ? JSON.parse(m[0])[0]?.results?.[0]?.n : undefined;
    const ok = got === want;
    const more = typeof got === "number" && got > want;
    if (!ok && (!more || exact)) bad++;
    const note = more ? (exact ? "  ✗ 審計表筆數必須完全相等，D1 比匯出多，請查" : "  （D1 比匯出多：D1 先前已有資料，例如網站已切換或本機測試）") : "";
    console.log(`  ${ok ? "✓" : more && !exact ? "!" : "✗"} ${table.padEnd(16)} Supabase ${String(want).padStart(6)}  D1 ${String(got).padStart(6)}${note}`);
  }
  if (bad) { console.error(`\n✗ ${bad} 張表筆數不符，請檢查上面的訊息`); process.exit(1); }
  console.log("\n✓ 核對完成");
}

// ── main ───────────────────────────────────────────────
if (!skipExport) await exportAll();
const { sqlPath, expected } = buildSql();
if (applyTarget) apply(sqlPath, expected, applyTarget);
else console.log("\n（沒帶 --apply，只產生 data.sql。加 --apply local 或 --apply remote 寫進 D1）");
