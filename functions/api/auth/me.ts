import type { Handler } from "../../_lib/env";
import { json } from "../../_lib/http";
import { getSessionUser } from "../../_lib/auth-server";

/** GET /api/auth/me → { user: { id, email, name, avatar } | null } */
export const onRequestGet: Handler = async ({ request, env }) => {
  const s = await getSessionUser(request, env);
  return json({ user: s ? { id: s.id, email: s.email, name: s.name, avatar: s.avatar } : null });
};
