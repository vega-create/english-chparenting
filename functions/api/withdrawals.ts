import { requireDb, type Handler } from "../_lib/env";
import { error, isSameOrigin, json, readJson } from "../_lib/http";
import { EXIT_REASONS, EXIT_TYPES, int, str } from "../_lib/validate";

/**
 * POST /api/withdrawals  退出紀錄（匿名墓碑）
 * 不需登入、**不讀 cookie**：這張表刻意沒有任何身分欄位，伺服器端也不去看是誰送的。
 * 沒有任何讀取端點；研究者用 wrangler d1 execute 讀。
 */
export const onRequestPost: Handler = async ({ request, env }) => {
  if (!isSameOrigin(request)) return error(403, "Forbidden");
  const b = await readJson<Record<string, unknown>>(request, 8 * 1024);
  if (!b) return error(400, "Invalid input");
  const exitType = str(b.exit_type, 16);
  if (!exitType || !EXIT_TYPES.has(exitType)) return error(400, "Invalid exit_type");
  const reason = b.reason == null ? null : str(b.reason, 16);
  if (b.reason != null && (!reason || !EXIT_REASONS.has(reason))) return error(400, "Invalid reason");
  const comment = b.comment == null ? null : str(b.comment, 300);
  if (b.comment != null && comment === null) return error(400, "comment too long");
  try {
    await requireDb(env)
      .prepare("INSERT INTO ae_withdrawals (ts, events_count, lessons_done, had_pretest, bucket, app_version, exit_type, reason, comment) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(new Date().toISOString(), int(b.events_count), int(b.lessons_done), typeof b.had_pretest === "boolean" ? (b.had_pretest ? 1 : 0) : null,
            str(b.bucket, 4), str(b.app_version, 16), exitType, reason, comment)
      .run();
  } catch (e) {
    console.error("ae_withdrawals insert failed", e);
    return error(500, "db");
  }
  return json({ ok: true });
};
