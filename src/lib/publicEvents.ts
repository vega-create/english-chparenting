'use client';
import { deviceId } from './deviceId';

/**
 * 不受研究同意閘門限制的輕量事件（docs/downloads-plan.md 第 4 節）。
 * 只帶裝置代號，不讀 cookie、不帶帳號；失敗就算了。
 *
 * 後端是 PR #2（Supabase → Cloudflare D1）的 Pages Function `POST /api/public-events`，
 * 可接受的 kind 是 "download"（點下載）與 "download_view"（開素材頁）。
 * PR #2 合併前這支 API 不存在，fetch 會 404，這裡吞掉不影響使用。
 */
export type PublicEventKind = 'download' | 'download_view';

export interface PublicEvent {
  kind: PublicEventKind;
  level?: number;
  mission?: number;
  item?: string;                      // 如 l3/m5-lesson-plan、role:teacher、week:2026-W51
  meta?: Record<string, unknown>;     // { role, from, week, kind }
}

export function trackPublic(e: PublicEvent): void {
  if (typeof window === 'undefined') return;
  const body = JSON.stringify([{
    device_id: deviceId(),
    kind: e.kind,
    level: e.level ?? null,
    mission: e.mission ?? null,
    item: e.item ?? null,
    meta: { ...e.meta, ref: document.referrer ? new URL(document.referrer).host : undefined },
  }]);
  try {
    // keepalive：點下載通常會跳轉或開新分頁，不用 keepalive 事件會被取消
    fetch('/api/public-events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  } catch { /* ignore */ }
}

const ROLE_KEY = 'ae_download_role';
export type SavedRole = 'teacher' | 'parent';
export function savedRole(): SavedRole | null {
  if (typeof window === 'undefined') return null;
  const v = localStorage.getItem(ROLE_KEY);
  return v === 'teacher' || v === 'parent' ? v : null;
}
export function saveRole(r: SavedRole) {
  try { localStorage.setItem(ROLE_KEY, r); } catch { /* ignore */ }
  trackPublic({ kind: 'download_view', item: `role:${r}`, meta: { role: r, from: 'downloads-page' } });
}
