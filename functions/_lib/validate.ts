/** 輸入驗證：欄位白名單、長度上限。對應原本 Supabase 時代由資料庫型別擋的部分。 */
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const EVENT_KINDS = new Set(["lesson_start", "lesson_end", "answer", "replay", "speak", "session", "abandon", "pretest", "posttest"]);
export const PUBLIC_EVENT_KINDS = new Set(["download", "download_view"]);
export const EXIT_TYPES = new Set(["consent_off", "delete"]);
export const EXIT_REASONS = new Set(["too_hard", "too_easy", "no_interest", "ads", "privacy", "no_need", "bug", "other"]);
export const AUDIO_SRC = new Set(["el", "human", "tts"]);

export function str(v: unknown, max: number): string | null {
  return typeof v === "string" && v.length > 0 && v.length <= max ? v : null;
}
export function int(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null;
}
export function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}
export function bool(v: unknown): number | null {
  return typeof v === "boolean" ? (v ? 1 : 0) : null;
}
/** 物件 → JSON 字串（不是物件、或太大就回 null） */
export function jsonText(v: unknown, maxBytes: number): string | null | undefined {
  if (v === null || v === undefined) return null;
  if (typeof v !== "object") return undefined;
  const s = JSON.stringify(v);
  return s.length <= maxBytes ? s : undefined;
}

export type EventRow = {
  device_id: string; kind: string; level: number | null; mission: number | null; step: string | null; item: string | null;
  correct: number | null; attempt: number | null; score: number | null; ms: number | null; meta: string | null;
  app_version: string | null; bucket: string | null; audio_src: string | null;
};

/** 一筆研究事件；不合格回 null（整批拒收，讓前端把資料留在佇列而不是靜默丟掉一部分） */
export function parseEvent(raw: unknown): EventRow | null {
  if (!raw || typeof raw !== "object") return null;
  const e = raw as Record<string, unknown>;
  const device_id = str(e.device_id, 64);
  const kind = str(e.kind, 32);
  if (!device_id || !UUID_RE.test(device_id) || !kind || !EVENT_KINDS.has(kind)) return null;
  const meta = jsonText(e.meta, 2048);
  if (meta === undefined) return null;
  const audio = e.audio_src == null ? null : str(e.audio_src, 8);
  if (e.audio_src != null && (!audio || !AUDIO_SRC.has(audio))) return null;
  return {
    device_id, kind,
    level: int(e.level), mission: int(e.mission),
    step: e.step == null ? null : str(e.step, 32),
    item: e.item == null ? null : str(e.item, 200),
    correct: bool(e.correct), attempt: int(e.attempt), score: num(e.score), ms: int(e.ms),
    meta,
    app_version: e.app_version == null ? null : str(e.app_version, 16),
    bucket: e.bucket == null ? null : str(e.bucket, 4),
    audio_src: audio,
  };
}
