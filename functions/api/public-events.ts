import { requireDb, type Handler } from "../_lib/env";
import { error, isSameOrigin, json, readJson } from "../_lib/http";
import { PUBLIC_EVENT_KINDS, UUID_RE, int, jsonText, str } from "../_lib/validate";

/**
 * POST /api/public-events  body = [{ device_id, kind, level?, mission?, item?, meta? }]（最多 20 筆）
 * 不受研究同意閘門限制的輕量事件（下載素材等，docs/downloads-plan.md 第 4 節）。
 * 刻意不讀 cookie、不存 user_id：這張表只有裝置代號。
 */
export const onRequestPost: Handler = async ({ request, env }) => {
  if (!isSameOrigin(request)) return error(403, "Forbidden");
  const body = await readJson<unknown>(request);
  if (!Array.isArray(body) || body.length < 1 || body.length > 20) return error(400, "Invalid input");
  const rows: { device_id: string; kind: string; level: number | null; mission: number | null; item: string | null; meta: string | null }[] = [];
  for (const raw of body) {
    if (!raw || typeof raw !== "object") return error(400, "Invalid event");
    const e = raw as Record<string, unknown>;
    const device_id = str(e.device_id, 64);
    const kind = str(e.kind, 32);
    const meta = jsonText(e.meta, 1024);
    if (!device_id || !UUID_RE.test(device_id) || !kind || !PUBLIC_EVENT_KINDS.has(kind) || meta === undefined) return error(400, "Invalid event");
    rows.push({ device_id, kind, level: int(e.level), mission: int(e.mission), item: e.item == null ? null : str(e.item, 200), meta });
  }
  const ts = new Date().toISOString();
  const db = requireDb(env);
  const sql = "INSERT INTO ae_public_events (device_id, ts, kind, level, mission, item, meta) VALUES (?, ?, ?, ?, ?, ?, ?)";
  try {
    await db.batch(rows.map((r) => db.prepare(sql).bind(r.device_id, ts, r.kind, r.level, r.mission, r.item, r.meta)));
  } catch (e) {
    console.error("ae_public_events insert failed", e);
    return error(500, "db");
  }
  return json({ inserted: rows.length });
};
