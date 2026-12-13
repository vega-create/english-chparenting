import type { Handler } from "../../_lib/env";
import { cookieHeader, json, withCookie } from "../../_lib/http";
import { SESSION_COOKIE } from "../../../src/lib/session";

/** POST /api/auth/logout → 清掉 session cookie */
export const onRequestPost: Handler = async ({ request }) => {
  const secure = new URL(request.url).protocol === "https:";
  return withCookie(json({ ok: true }), cookieHeader(SESSION_COOKIE, "", { path: "/", maxAge: 0, secure }));
};
