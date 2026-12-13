'use client';

/**
 * 打自己網站的 Pages Functions（/api/*）。
 * 回傳形狀刻意跟 supabase-js 一樣是 { data, error }，auth.ts / analytics.ts 的錯誤處理（標記待重試、放回佇列）才不用重寫。
 * cookie 由瀏覽器自動帶（同站），前端不碰 token。
 */
export type ApiError = { status: number; message: string };
export type ApiResult<T> = { data: T | null; error: ApiError | null };

export async function api<T = unknown>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<ApiResult<T>> {
  const { json, ...rest } = init;
  const headers = new Headers(rest.headers);
  if (json !== undefined) headers.set('Content-Type', 'application/json');
  try {
    const res = await fetch(path, {
      ...rest,
      headers,
      body: json !== undefined ? JSON.stringify(json) : rest.body,
      credentials: 'same-origin',
      cache: 'no-store',
    });
    let body: unknown = null;
    try { body = await res.json(); } catch { /* 空回應 */ }
    if (!res.ok) {
      const msg = body && typeof body === 'object' && typeof (body as { error?: unknown }).error === 'string'
        ? (body as { error: string }).error : `HTTP ${res.status}`;
      return { data: null, error: { status: res.status, message: msg } };
    }
    return { data: body as T, error: null };
  } catch (e) {
    return { data: null, error: { status: 0, message: e instanceof Error ? e.message : 'network' } };
  }
}
