import { requireDb, type Handler } from "../../../_lib/env";
import { error, isSameOrigin, json } from "../../../_lib/http";
import { getSessionUser } from "../../../_lib/auth-server";
import { UUID_RE } from "../../../_lib/validate";

/** DELETE /api/me/kids/:id → 只刪自己帳號底下那一列 */
export const onRequestDelete: Handler<{ id: string }> = async ({ request, env, params }) => {
  if (!isSameOrigin(request)) return error(403, "Forbidden");
  const s = await getSessionUser(request, env);
  if (!s) return error(401, "Unauthorized");
  if (!UUID_RE.test(params.id)) return error(400, "Invalid id");
  await requireDb(env).prepare("DELETE FROM ae_kids WHERE id = ? AND user_id = ?").bind(params.id, s.id).run();
  return json({ ok: true });
};
