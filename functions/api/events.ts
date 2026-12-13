import { requireDb, type Handler } from "../_lib/env";
import { error, isSameOrigin, json, readJson } from "../_lib/http";
import { getSessionUser } from "../_lib/auth-server";
import { parseEvent, type EventRow } from "../_lib/validate";

/**
 * POST /api/events  body = LearnEvent 列陣（最多 50 筆）
 * 不需登入（原 RLS insert any）。user_id 由伺服器從 cookie 決定：有登入就填、沒有就 NULL；body 裡的 user_id 一律忽略。
 * 任何一筆不合格就整批 400，前端會把整批留在佇列重送，不會靜默少掉幾筆。
 */
export const onRequestPost: Handler = async ({ request, env }) => {
  if (!isSameOrigin(request)) return error(403, "Forbidden");
  const body = await readJson<unknown>(request);
  if (!Array.isArray(body) || body.length < 1 || body.length > 50) return error(400, "Invalid input");
  const rows: EventRow[] = [];
  for (const raw of body) {
    const e = parseEvent(raw);
    if (!e) return error(400, "Invalid event");
    rows.push(e);
  }
  const s = await getSessionUser(request, env);
  const userId = s?.id ?? null;
  const ts = new Date().toISOString();
  const db = requireDb(env);
  const sql =
    "INSERT INTO ae_events (device_id, user_id, ts, kind, level, mission, step, item, correct, attempt, score, ms, meta, app_version, bucket, audio_src) " +
    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
  try {
    await db.batch(rows.map((r) => db.prepare(sql).bind(r.device_id, userId, ts, r.kind, r.level, r.mission, r.step, r.item, r.correct, r.attempt, r.score, r.ms, r.meta, r.app_version, r.bucket, r.audio_src)));
  } catch (e) {
    console.error("ae_events insert failed", e);
    return error(500, "db");
  }
  return json({ inserted: rows.length });
};
