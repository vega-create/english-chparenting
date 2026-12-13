'use client';
import { api } from './api';
import { APP_VERSION } from './version';
import { defaultBucket } from './experiment';
import { CONSENT_VERSION } from './research';

/**
 * 學習行為記錄（給日後論文用）。
 *
 * 三個原則：
 * 1. 不記個資 —— 使用者只用一組隨機 UUID（device_id）代表，跟真實身分無關
 * 2. 家長沒同意就完全不寫入
 * 3. 只記「做了什麼」，不記「說了什麼」—— 口說只存分數不存辨識文字
 *
 * 送出方式是「批次 + 失敗就算了」：孩子在學習，不該因為記錄失敗被打斷。
 */

const CONSENT_KEY = 'ae_research_consent';

/** 目前登入的帳號 id（AuthProvider 設定）。只用來判斷「要不要打需要登入的端點」，不會送到伺服器。 */
let userId: string | null = null;
export function setAnalyticsUser(id: string | null) { userId = id; }

export type EventKind =
  | 'lesson_start' | 'lesson_end' | 'answer' | 'replay' | 'speak' | 'session'
  | 'abandon'      // 中途離開（沒走到破關就退出）
  | 'pretest' | 'posttest';   // 前測／後測，用來證明「有沒有進步」

export interface LearnEvent {
  kind: EventKind;
  level?: number;
  mission?: number;
  step?: string;
  item?: string;      // 題目 ID
  correct?: boolean;
  attempt?: number;   // 第幾次嘗試
  score?: number;
  ms?: number;        // 作答耗時 —— 能分辨「會但慢」和「猜對」，分數看不出這個差別
  /**
   * 這次播的音檔是什麼來源。之後想比較「AI 合成語音 vs 真人配音對學習的影響」
   * 就靠這個欄位切；現在不記，之後要補就得重錄。
   *   el    = ElevenLabs 合成（目前絕大多數）
   *   human = 真人錄音
   *   tts   = 瀏覽器內建語音（沒有檔案時的 fallback，音質最差）
   */
  audioSrc?: 'el' | 'human' | 'tts';
  meta?: Record<string, unknown>;
}

/** 隨機裝置代號（不含任何個資，清瀏覽器就會換一組） */
export { deviceId } from './deviceId';
import { deviceId } from './deviceId';

export function hasConsent(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(CONSENT_KEY) === '1';
}

/**
 * 設定同意，並寫一筆紀錄到 ae_consents（IRB 送審時要證明有取得同意、何時、哪一版同意書）。
 * 每次開／關都是新的一列（審計軌跡），不是覆蓋。沒登入就只存本機。
 * 回傳 true = 雲端也寫成功了（沒登入回 false，但本機一定有記）。
 */
export async function setConsent(on: boolean): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (on) localStorage.setItem(CONSENT_KEY, '1');
  else localStorage.removeItem(CONSENT_KEY);
  if (!userId) return false;           // 沒登入：只存本機，登入時 syncConsentToCloud 會補
  return recordConsent(userId, on);
}

/** 寫一筆同意／撤回紀錄到 /api/me/consents（伺服器用 cookie 認人；沒登入會回 401 → false） */
async function recordConsent(uid: string, on: boolean): Promise<boolean> {
  const { error } = await api('/api/me/consents', {
    method: 'POST',
    json: { consented: on, consent_version: CONSENT_VERSION, device_id: deviceId(), app_version: APP_VERSION },
  });
  if (error) return false;
  try { localStorage.setItem(CONSENT_SYNCED_KEY, uid); } catch { /* ignore */ }
  return true;
}

/** 登入前就在本機同意過 → 登入時補一筆到雲端（每個帳號只補一次） */
const CONSENT_SYNCED_KEY = 'ae_research_consent_synced';
export async function syncConsentToCloud(uid: string): Promise<void> {
  if (typeof window === 'undefined' || !hasConsent()) return;
  try { if (localStorage.getItem(CONSENT_SYNCED_KEY) === uid) return; } catch { return; }
  try { await recordConsent(uid, true); } catch { /* 下次登入再試 */ }
}

// ── 批次送出 ────────────────────────────────────────────
let queue: Record<string, unknown>[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

const MAX_QUEUE = 200;   // 離線太久就丟掉最舊的，不讓記憶體無限長

async function flush() {
  timer = null;
  if (!queue.length) return;
  const batch = queue;
  queue = [];
  // 一次最多 50 筆（伺服器上限）；失敗的放回佇列，恢復連線（online）或下一批時再送。記錄失敗不影響學習。
  for (let i = 0; i < batch.length; i += 50) {
    const chunk = batch.slice(i, i + 50);
    const { error } = await api('/api/events', { method: 'POST', json: chunk });
    if (error && error.status !== 400) queue = [...chunk, ...queue].slice(-MAX_QUEUE);
    // 400 = 伺服器判定格式不合，重送也不會過，直接丟掉這批
  }
}

/** 恢復連線時把積著的事件送出（AuthProvider 監聽 online 事件呼叫） */
export function flushPendingEvents() {
  if (typeof window === 'undefined' || !queue.length) return;
  if (timer) { clearTimeout(timer); timer = null; }
  flush();
}

export function track(e: LearnEvent) {
  if (typeof window === 'undefined' || !hasConsent()) return;
  queue.push({
    device_id: deviceId(),
    // user_id 不由前端填：伺服器從 session cookie 決定（有登入才有）
    app_version: APP_VERSION,   // 改版後的資料才切得開
    bucket: defaultBucket(),    // A/B 分組，之後要做因果推論用
    kind: e.kind,
    level: e.level ?? null,
    mission: e.mission ?? null,
    step: e.step ?? null,
    item: e.item ?? null,
    correct: e.correct ?? null,
    attempt: e.attempt ?? null,
    score: e.score ?? null,
    ms: e.ms ?? null,
    audio_src: e.audioSrc ?? null,
    meta: e.meta ?? null,
  });
  if (queue.length >= 20) { flush(); return; }
  if (!timer) timer = setTimeout(flush, 5000);
}

/**
 * 退出時的匿名狀態快照，給退出問卷一起寫入。
 * 完全不含身分欄位——只回答「退出時大概是什麼狀態」，不回答「是誰」。
 * 沒登入的話拿不到事件數（伺服器只回自己的），回傳 null 就好，不要硬猜。
 */
export async function exitContext(): Promise<{
  events_count: number | null; lessons_done: number | null;
  had_pretest: boolean; bucket: string; app_version: string;
}> {
  const base = { events_count: null, lessons_done: null, had_pretest: false,
                 bucket: defaultBucket(), app_version: APP_VERSION };
  if (!userId) return base;
  const { data } = await api<{ events_count: number; lessons_done: number; had_pretest: boolean }>('/api/me/events/summary');
  if (!data) return base;
  return { ...base, events_count: data.events_count, lessons_done: data.lessons_done, had_pretest: data.had_pretest };
}

/**
 * 撤回：刪掉這個帳號在研究資料裡的所有紀錄。
 *
 * ⚠️ 這裡**不寫**退出紀錄（墓碑）。墓碑由退出問卷那一步寫，
 *    不管家長有沒有填原因都會寫、而且只寫一筆——
 *    分兩個地方寫會變成同一次退出算成兩人，流失率直接失真。
 *
 * 只有登入時做得到。未登入的資料只有隨機 device_id，
 * 資料庫無從驗證那組代號真的屬於誰，開放用 device_id 刪等於任何人都能刪光整張表。
 * 所以未登入的資料在設計上就是不可回溯的匿名資料——同意書要據實說明。
 *
 * 回傳 'ok' | 'not-logged-in' | 'error'
 */
export async function deleteMyResearchData(): Promise<'ok' | 'not-logged-in' | 'error'> {
  queue = [];                       // 還沒送出的先丟掉，不然刪完又被補寫進去
  if (timer) { clearTimeout(timer); timer = null; }
  if (!userId) return 'not-logged-in';
  // 伺服器端一個交易：刪掉自己的事件 ＋ 寫一筆 consented=false 的撤回紀錄，一起成功或一起失敗（審計軌跡不會缺）
  const { error } = await api('/api/me/events', {
    method: 'DELETE',
    json: { consent_version: CONSENT_VERSION, device_id: deviceId(), app_version: APP_VERSION },
  });
  if (error) return error.status === 401 ? 'not-logged-in' : 'error';
  try { localStorage.removeItem(CONSENT_KEY); localStorage.setItem(CONSENT_SYNCED_KEY, userId); } catch { /* ignore */ }
  return 'ok';
}

/** 關頁前把還沒送的補送掉 */
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => { if (queue.length) flush(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && queue.length) flush();
  });
}
