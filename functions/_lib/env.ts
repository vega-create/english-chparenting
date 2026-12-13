/**
 * Pages Functions 的執行環境：D1 binding 與 secrets。
 * 型別自己宣告（不 import @cloudflare/workers-types），避免它的全域宣告跟 tsconfig 的 DOM lib 打架；
 * next build 的型別檢查也會掃到 functions/，所以這裡只能用標準 Web API。
 */
export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta?: { changes?: number } }>;
}
export interface D1Like {
  prepare(sql: string): D1PreparedStatementLike;
  batch<T = unknown>(statements: D1PreparedStatementLike[]): Promise<T[]>;
}

export interface Env {
  DB?: D1Like;
  AUTH_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  /** 本機測試可指到假的 Google（scripts/mock-google.mjs）；正式環境不設，用 Google 的 */
  OAUTH_AUTHORIZE_URL?: string;
  OAUTH_TOKEN_URL?: string;
  OAUTH_USERINFO_URL?: string;
}

/** Pages Functions 的 context（只宣告用到的欄位） */
export interface Ctx<P extends Record<string, string> = Record<string, string>> {
  request: Request;
  env: Env;
  params: P;
  next: () => Promise<Response>;
  waitUntil: (p: Promise<unknown>) => void;
}
export type Handler<P extends Record<string, string> = Record<string, string>> = (ctx: Ctx<P>) => Promise<Response> | Response;

export function requireDb(env: Env): D1Like {
  if (!env.DB) throw new Error("D1 binding DB not available");
  return env.DB;
}

export const GOOGLE = {
  authorize: (env: Env) => env.OAUTH_AUTHORIZE_URL || "https://accounts.google.com/o/oauth2/v2/auth",
  token: (env: Env) => env.OAUTH_TOKEN_URL || "https://oauth2.googleapis.com/token",
  userinfo: (env: Env) => env.OAUTH_USERINFO_URL || "https://openidconnect.googleapis.com/v1/userinfo",
};
