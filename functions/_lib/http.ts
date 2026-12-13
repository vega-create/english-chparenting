/** Response 小工具：/api/* 一律 no-store；cookie 用原生 Set-Cookie。 */
const NO_STORE = "no-store";

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": NO_STORE, ...headers },
  });
}

export function error(status: number, message: string): Response {
  return json({ error: message }, status);
}

export function redirect(location: string, status = 302): Response {
  return new Response(null, { status, headers: { Location: location, "Cache-Control": NO_STORE } });
}

export interface CookieOptions {
  maxAge?: number;      // 秒；0 = 立刻刪除
  path?: string;
  secure?: boolean;
  httpOnly?: boolean;
  sameSite?: "Lax" | "Strict" | "None";
}

export function cookieHeader(name: string, value: string, o: CookieOptions = {}): string {
  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${o.path ?? "/"}`];
  if (o.maxAge !== undefined) parts.push(`Max-Age=${o.maxAge}`);
  if (o.httpOnly !== false) parts.push("HttpOnly");
  if (o.secure) parts.push("Secure");
  parts.push(`SameSite=${o.sameSite ?? "Lax"}`);
  return parts.join("; ");
}

export function withCookie(res: Response, cookie: string): Response {
  res.headers.append("Set-Cookie", cookie);
  return res;
}

/** 只放行同站或無來源（直接輸入網址）的請求，擋掉別站用使用者 cookie 打寫入端點 */
export function isSameOrigin(request: Request): boolean {
  const url = new URL(request.url);
  const site = request.headers.get("Sec-Fetch-Site");
  if (site && site !== "same-origin" && site !== "none") return false;
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) return false;
  return true;
}

export async function readJson<T = unknown>(request: Request, maxBytes = 256 * 1024): Promise<T | null> {
  const len = Number(request.headers.get("Content-Length") || 0);
  if (len > maxBytes) return null;
  try {
    const text = await request.text();
    if (text.length > maxBytes) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}
