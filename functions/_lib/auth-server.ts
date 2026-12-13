/**
 * 伺服器端登入狀態（Pages Functions）。
 * - 從 cookie 讀 session（簽章 + 到期檢查）
 * - Google OAuth 登入後把使用者對應到 users 表（先比 google_sub，再比 email；都沒有就建新列）
 * 邏輯來自 learn-chparenting src/lib/auth-server.ts，只把取 D1／secret 的方式改成從 env 傳入。
 */
import { parseCookies, readSession, SESSION_COOKIE, type SessionPayload, type SessionUser } from "../../src/lib/session";
import type { D1Like, Env } from "./env";

export async function getSessionUser(request: Request, env: Env): Promise<SessionPayload | null> {
  if (!env.AUTH_SECRET) return null;
  const cookies = parseCookies(request.headers.get("cookie"));
  return readSession(cookies[SESSION_COOKIE], env.AUTH_SECRET);
}

export interface GoogleProfile {
  sub: string;
  email: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

interface UserRow {
  id: string;
  email: string;
  name: string | null;
  avatar: string | null;
  google_sub: string | null;
}

/** 以 Google 資料找或建使用者；回傳 session 要放的欄位。id 沿用既有列（搬遷來的 Supabase UUID），新使用者才產新 UUID。 */
export async function upsertUserFromGoogle(db: D1Like, profile: GoogleProfile): Promise<SessionUser> {
  const email = profile.email.trim().toLowerCase();
  const name = profile.name?.trim() || null;
  const avatar = profile.picture || null;
  const now = new Date().toISOString();

  const existing =
    (await db.prepare("SELECT id, email, name, avatar, google_sub FROM users WHERE google_sub = ?").bind(profile.sub).first<UserRow>()) ??
    (await db.prepare("SELECT id, email, name, avatar, google_sub FROM users WHERE email = ?").bind(email).first<UserRow>());

  if (existing) {
    await db
      .prepare("UPDATE users SET email = ?, name = ?, avatar = ?, google_sub = ?, last_login_at = ? WHERE id = ?")
      .bind(email, name ?? existing.name, avatar ?? existing.avatar, profile.sub, now, existing.id)
      .run();
    return { id: existing.id, email, name: name ?? existing.name, avatar: avatar ?? existing.avatar };
  }

  const id = crypto.randomUUID();
  await db
    .prepare("INSERT INTO users (id, email, name, avatar, google_sub, created_at, last_login_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(id, email, name, avatar, profile.sub, now, now)
    .run();
  return { id, email, name, avatar };
}
