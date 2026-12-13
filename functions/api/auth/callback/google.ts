import { GOOGLE, requireDb, type Handler } from "../../../_lib/env";
import { cookieHeader, redirect, withCookie } from "../../../_lib/http";
import { upsertUserFromGoogle, type GoogleProfile } from "../../../_lib/auth-server";
import { OAUTH_COOKIE, SESSION_COOKIE, SESSION_TTL_SECONDS, createSessionToken, parseCookies, verifyToken } from "../../../../src/lib/session";

/**
 * GET /api/auth/callback/google?code=...&state=...
 * Google 導回來：驗 state → 換 token → 取 userinfo → 對應 users 表 → 發 session cookie → 回原頁（帶 ?signed_in=1 讓前端跑同步）
 * 任何失敗都導回 /parents?login_error=...，不留半套狀態。
 */
export const onRequestGet: Handler = async ({ request, env }) => {
  const url = new URL(request.url);
  const secure = url.protocol === "https:";
  const clearOauth = cookieHeader(OAUTH_COOKIE, "", { path: "/api/auth", maxAge: 0, secure });
  const fail = (code: string) => withCookie(redirect(`${url.origin}/parents?login_error=${code}`), clearOauth);

  if (!env.AUTH_SECRET || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return fail("not_configured");
  if (url.searchParams.get("error")) return fail("denied");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) return fail("missing_code");

  const cookies = parseCookies(request.headers.get("cookie"));
  const oauth = await verifyToken<{ state: string; verifier: string; next: string; exp: number }>(cookies[OAUTH_COOKIE], env.AUTH_SECRET);
  if (!oauth || oauth.state !== state || oauth.exp * 1000 < Date.now()) return fail("bad_state");

  const tokenRes = await fetch(GOOGLE.token(env), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${url.origin}/api/auth/callback/google`,
      grant_type: "authorization_code",
      code_verifier: oauth.verifier,
    }),
  });
  if (!tokenRes.ok) {
    console.error("google token exchange failed", tokenRes.status, (await tokenRes.text()).slice(0, 200));
    return fail("token");
  }
  const token = (await tokenRes.json()) as { access_token?: string };
  if (!token.access_token) return fail("token");

  const infoRes = await fetch(GOOGLE.userinfo(env), { headers: { Authorization: `Bearer ${token.access_token}` } });
  if (!infoRes.ok) return fail("userinfo");
  const profile = (await infoRes.json()) as GoogleProfile;
  if (!profile.sub || !profile.email || profile.email_verified === false) return fail("userinfo");

  let user;
  try {
    user = await upsertUserFromGoogle(requireDb(env), profile);
  } catch (e) {
    console.error("upsertUserFromGoogle failed", e);
    return fail("db");
  }

  const dest = new URL(oauth.next || "/home", url.origin);
  dest.searchParams.set("signed_in", "1");
  const res = redirect(dest.toString());
  withCookie(res, cookieHeader(SESSION_COOKIE, await createSessionToken(user, env.AUTH_SECRET), { path: "/", maxAge: SESSION_TTL_SECONDS, secure }));
  return withCookie(res, clearOauth);
};
