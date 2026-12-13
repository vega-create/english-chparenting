import { requireDb, type Handler } from "../../_lib/env";
import { error, isSameOrigin, json, readJson } from "../../_lib/http";
import { getSessionUser } from "../../_lib/auth-server";
import { UUID_RE, jsonText, str } from "../../_lib/validate";

type KidRow = { id: string; name: string; avatar: string | null; data: string; created_at: string };
type LegacyRow = { kid_name: string | null; avatar: string | null; data: string };
const parse = (s: string) => { try { return JSON.parse(s); } catch { return { completed: {} }; } };

/**
 * GET /api/me/kids → { kids: [{id,name,avatar,data,created_at}], legacy: {kid_name,avatar,data} | null }
 * legacy 是舊版單一進度表 ae_progress，只在這個帳號還沒有任何孩子時回傳（第一次升級用）。
 */
export const onRequestGet: Handler = async ({ request, env }) => {
  const s = await getSessionUser(request, env);
  if (!s) return error(401, "Unauthorized");
  const db = requireDb(env);
  const { results } = await db.prepare("SELECT id, name, avatar, data, created_at FROM ae_kids WHERE user_id = ? ORDER BY created_at ASC").bind(s.id).all<KidRow>();
  const kids = results.map((r) => ({ ...r, data: parse(r.data) }));
  let legacy: { kid_name: string | null; avatar: string | null; data: unknown } | null = null;
  if (!kids.length) {
    const row = await db.prepare("SELECT kid_name, avatar, data FROM ae_progress WHERE user_id = ?").bind(s.id).first<LegacyRow>();
    if (row) legacy = { kid_name: row.kid_name, avatar: row.avatar, data: parse(row.data) };
  }
  return json({ kids, legacy });
};

/**
 * PUT /api/me/kids  body = { kids: [{ id, name, avatar, data }] }（1–20 筆）
 * 整批 upsert，user_id 一律是 session 的 id（不接受 body 裡的 user_id）。
 */
export const onRequestPut: Handler = async ({ request, env }) => {
  if (!isSameOrigin(request)) return error(403, "Forbidden");
  const s = await getSessionUser(request, env);
  if (!s) return error(401, "Unauthorized");
  const body = await readJson<{ kids?: unknown }>(request, 2 * 1024 * 1024);
  const list = body && Array.isArray(body.kids) ? body.kids : null;
  if (!list || list.length < 1 || list.length > 20) return error(400, "Invalid input");

  const now = new Date().toISOString();
  const rows: { id: string; name: string; avatar: string | null; data: string }[] = [];
  for (const raw of list) {
    if (!raw || typeof raw !== "object") return error(400, "Invalid kid");
    const k = raw as Record<string, unknown>;
    const id = str(k.id, 36);
    const data = jsonText(k.data, 64 * 1024);
    if (!id || !UUID_RE.test(id) || !data) return error(400, "Invalid kid");
    const avatar = k.avatar == null ? null : str(k.avatar, 32);
    rows.push({ id, name: str(k.name, 40) ?? "小冒險家", avatar, data });
  }
  const db = requireDb(env);
  const sql =
    "INSERT INTO ae_kids (id, user_id, name, avatar, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) " +
    "ON CONFLICT (id) DO UPDATE SET name = excluded.name, avatar = excluded.avatar, data = excluded.data, updated_at = excluded.updated_at " +
    "WHERE ae_kids.user_id = excluded.user_id";
  try {
    await db.batch(rows.map((r) => db.prepare(sql).bind(r.id, s.id, r.name, r.avatar, r.data, now, now)));
  } catch (e) {
    console.error("ae_kids upsert failed", e);
    return error(500, "db");
  }
  return json({ ok: true, count: rows.length });
};
