import { test } from "node:test";
import assert from "node:assert/strict";
import { createSessionToken, readSession, signPayload, verifyToken, parseCookies, sha256base64url, randomToken, SESSION_COOKIE } from "../src/lib/session.ts";

const SECRET = "test-secret-please-ignore";
const user = { id: "11111111-2222-4333-8444-555555555555", email: "p@example.com", name: "家長", avatar: null };

test("cookie 名稱是冒險英語自己的，不跟 learn 共用", () => {
  assert.equal(SESSION_COOKIE, "ae_session");
});

test("簽章 → 驗章 → 讀回 session", async () => {
  const tok = await createSessionToken(user, SECRET);
  const s = await readSession(tok, SECRET);
  assert.ok(s);
  assert.equal(s.id, user.id);
  assert.equal(s.email, user.email);
});

test("改一個字元就驗不過；換 secret 也驗不過", async () => {
  const tok = await createSessionToken(user, SECRET);
  const tampered = tok.slice(0, 5) + (tok[5] === "a" ? "b" : "a") + tok.slice(6);
  assert.equal(await verifyToken(tampered, SECRET), null);
  assert.equal(await readSession(tok, "another-secret"), null);
  assert.equal(await readSession("garbage", SECRET), null);
  assert.equal(await readSession(undefined, SECRET), null);
});

test("過期的 session 讀回 null", async () => {
  const tok = await createSessionToken(user, SECRET, new Date("2026-01-01T00:00:00Z"));
  assert.ok(await readSession(tok, SECRET, new Date("2026-01-15T00:00:00Z")));
  assert.equal(await readSession(tok, SECRET, new Date("2026-02-15T00:00:00Z")), null);
});

test("OAuth 暫存 payload 可以簽出來再驗回", async () => {
  const p = { state: randomToken(24), verifier: randomToken(48), next: "/home", exp: 1 };
  const tok = await signPayload(p, SECRET);
  assert.deepEqual(await verifyToken(tok, SECRET), p);
});

test("PKCE challenge 是 verifier 的 SHA-256 base64url", async () => {
  // RFC 7636 附錄 B 範例
  const v = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
  assert.equal(await sha256base64url(v), "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
});

test("parseCookies", () => {
  assert.deepEqual(parseCookies("a=1; ae_session=x.y; b=%20z"), { a: "1", ae_session: "x.y", b: " z" });
  assert.deepEqual(parseCookies(null), {});
});
