import { requireDb, type Handler } from "../../../_lib/env";
import { error, isSameOrigin, json, readJson } from "../../../_lib/http";
import { getSessionUser } from "../../../_lib/auth-server";
import { str } from "../../../_lib/validate";

/**
 * DELETE /api/me/events  body = { consent_version, device_id?, app_version? }
 * 家長撤回並刪除研究資料：一個 batch 同時「刪掉自己的 ae_events」＋「寫一筆 consented=0 的同意紀錄」，
 * 兩者一起成功或一起失敗，審計軌跡不會缺一筆。
 * 這裡不寫退出紀錄（墓碑）——那由退出問卷（POST /api/withdrawals）寫，不管有沒有填原因都只寫一筆。
 */
export const onRequestDelete: Handler = async ({ request, env }) => {
  if (!isSameOrigin(request)) return error(403, "Forbidden");
  const s = await getSessionUser(request, env);
  if (!s) return error(401, "Unauthorized");
  const body = (await readJson<Record<string, unknown>>(request)) ?? {};
  const version = str(body.consent_version, 16);
  if (!version) return error(400, "consent_version required");
  const db = requireDb(env);
  try {
    await db.batch([
      db.prepare("DELETE FROM ae_events WHERE user_id = ?").bind(s.id),
      db.prepare("INSERT INTO ae_consents (user_id, consented, consent_version, device_id, app_version, created_at) VALUES (?, 0, ?, ?, ?, ?)")
        .bind(s.id, version, str(body.device_id, 64), str(body.app_version, 16), new Date().toISOString()),
    ]);
  } catch (e) {
    console.error("delete research data failed", e);
    return error(500, "db");
  }
  return json({ ok: true });
};
