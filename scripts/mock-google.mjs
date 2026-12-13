#!/usr/bin/env node
/**
 * 本機測登入用的假 Google OAuth（不用在 Google Console 加 localhost redirect URI）。
 *
 *   node scripts/mock-google.mjs            # http://localhost:8799
 *
 * 搭配 .dev.vars：
 *   OAUTH_AUTHORIZE_URL=http://localhost:8799/authorize
 *   OAUTH_TOKEN_URL=http://localhost:8799/token
 *   OAUTH_USERINFO_URL=http://localhost:8799/userinfo
 *
 * /authorize 顯示一個小表單讓你填 email／名字，送出就帶 code 導回網站的 callback。
 * 只檢查 PKCE（code_verifier 的 SHA-256 要等於 code_challenge），其他一律放行。正式環境不會用到這支。
 */
import { createServer } from "node:http";
import { createHash, randomUUID } from "node:crypto";

const PORT = Number(process.env.PORT || 8799);
const codes = new Map(); // code → { challenge, profile }

const b64url = (buf) => buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const html = (s) => ({ "Content-Type": "text/html; charset=utf-8", body: s });

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const send = (status, headers, body) => { res.writeHead(status, headers); res.end(body); };

  if (url.pathname === "/authorize" && req.method === "GET") {
    const q = Object.fromEntries(url.searchParams);
    const page = html(`<!doctype html><meta charset="utf-8"><title>假 Google 登入</title>
<body style="font-family:system-ui;max-width:420px;margin:40px auto">
<h2>假 Google（本機測試）</h2>
<form method="post" action="/authorize">
${Object.entries(q).map(([k, v]) => `<input type="hidden" name="${k}" value="${String(v).replace(/"/g, "&quot;")}">`).join("")}
<label>Email <input name="email" value="parent@example.com" style="width:100%"></label><br><br>
<label>名字 <input name="name" value="測試家長" style="width:100%"></label><br><br>
<label>sub（Google 帳號代號） <input name="sub" value="mock-sub-1" style="width:100%"></label><br><br>
<button>登入</button></form></body>`);
    return send(200, { "Content-Type": page["Content-Type"] }, page.body);
  }

  if (url.pathname === "/authorize" && req.method === "POST") {
    let raw = ""; for await (const c of req) raw += c;
    const f = Object.fromEntries(new URLSearchParams(raw));
    const code = randomUUID();
    codes.set(code, { challenge: f.code_challenge, profile: { sub: f.sub || "mock-sub-1", email: f.email || "parent@example.com", email_verified: true, name: f.name || "測試家長", picture: "" } });
    const back = new URL(f.redirect_uri);
    back.searchParams.set("code", code);
    back.searchParams.set("state", f.state || "");
    return send(302, { Location: back.toString() }, "");
  }

  if (url.pathname === "/token" && req.method === "POST") {
    let raw = ""; for await (const c of req) raw += c;
    const f = Object.fromEntries(new URLSearchParams(raw));
    const entry = codes.get(f.code);
    if (!entry) return send(400, { "Content-Type": "application/json" }, JSON.stringify({ error: "invalid_grant" }));
    const expect = b64url(createHash("sha256").update(f.code_verifier || "").digest());
    if (expect !== entry.challenge) return send(400, { "Content-Type": "application/json" }, JSON.stringify({ error: "invalid_pkce" }));
    codes.delete(f.code);
    const token = randomUUID();
    codes.set(`tok:${token}`, entry);
    return send(200, { "Content-Type": "application/json" }, JSON.stringify({ access_token: token, token_type: "Bearer", expires_in: 3600 }));
  }

  if (url.pathname === "/userinfo") {
    const tok = (req.headers.authorization || "").replace(/^Bearer /, "");
    const entry = codes.get(`tok:${tok}`);
    if (!entry) return send(401, { "Content-Type": "application/json" }, JSON.stringify({ error: "invalid_token" }));
    return send(200, { "Content-Type": "application/json" }, JSON.stringify(entry.profile));
  }

  send(404, {}, "not found");
}).listen(PORT, () => console.log(`假 Google 在 http://localhost:${PORT}（/authorize /token /userinfo）`));
