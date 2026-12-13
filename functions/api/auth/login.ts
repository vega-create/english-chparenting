import { GOOGLE, type Handler } from "../../_lib/env";
import { cookieHeader, redirect, withCookie } from "../../_lib/http";
import { OAUTH_COOKIE, randomToken, sha256base64url, signPayload } from "../../../src/lib/session";

/**
 * GET /api/auth/login?next=/home
 * 產生 state + PKCE，存進簽章 cookie（10 分鐘），導去 Google 同意畫面。
 */
export const onRequestGet: Handler = async ({ request, env }) => {
  const url = new URL(request.url);
  if (!env.GOOGLE_CLIENT_ID || !env.AUTH_SECRET) return redirect(`${url.origin}/parents?login_error=not_configured`);

  const nextParam = url.searchParams.get("next") || "/home";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/home";
  const state = randomToken(24);
  const verifier = randomToken(48);
  const challenge = await sha256base64url(verifier);

  const google = new URL(GOOGLE.authorize(env));
  google.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  google.searchParams.set("redirect_uri", `${url.origin}/api/auth/callback/google`);
  google.searchParams.set("response_type", "code");
  google.searchParams.set("scope", "openid email profile");
  google.searchParams.set("state", state);
  google.searchParams.set("code_challenge", challenge);
  google.searchParams.set("code_challenge_method", "S256");
  google.searchParams.set("prompt", "select_account"); // 家長選自己的帳號

  const payload = { state, verifier, next, exp: Math.floor(Date.now() / 1000) + 600 };
  return withCookie(
    redirect(google.toString()),
    cookieHeader(OAUTH_COOKIE, await signPayload(payload, env.AUTH_SECRET), { path: "/api/auth", maxAge: 600, secure: url.protocol === "https:" }),
  );
};
