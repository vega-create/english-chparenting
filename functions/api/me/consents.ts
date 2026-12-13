import { requireDb, type Handler } from "../../_lib/env";
import { error, isSameOrigin, json, readJson } from "../../_lib/http";
import { getSessionUser } from "../../_lib/auth-server";
import { str } from "../../_lib/validate";

/**
 * POST /api/me/consents  body = { consented: boolean, consent_version, device_id?, app_version? }
 * 每次開／關一列（IRB 審計軌跡），不覆蓋。user_id 一律是 session 的 id。
 */
export const onRequestPost: Handler = async ({ request, env }) => {
  if (!isSameOrigin(request)) return error(403, "Forbidden");
  const s = await getSessionUser(request, env);
  if (!s) return error(401, "Unauthorized");
  const body = await readJson<Record<string, unknown>>(request);
  const version = body ? str(body.consent_version, 16) : null;
  if (!body || typeof body.consented !== "boolean" || !version) return error(400, "Invalid input");
  try {
    await requireDb(env)
      .prepare("INSERT INTO ae_consents (user_id, consented, consent_version, device_id, app_version, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(s.id, body.consented ? 1 : 0, version, str(body.device_id, 64), str(body.app_version, 16), new Date().toISOString())
      .run();
  } catch (e) {
    console.error("ae_consents insert failed", e);
    return error(500, "db");
  }
  return json({ ok: true });
};
