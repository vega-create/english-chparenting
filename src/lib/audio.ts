import { registerAudioChannel, stopOtherChannels, isMicListening } from './audioBus';

// 目前正在播的課程音檔。開新的一定先停舊的 —— 兩個同時響聽起來就像回音。
let currentClip: HTMLAudioElement | null = null;

export function stopClip(): void {
  if (currentClip) {
    currentClip.pause();
    currentClip.currentTime = 0;
    currentClip = null;
  }
}

// 播放單一 mp3；播完 resolve(true)，檔案不存在/失敗/被新的打斷 resolve(false)
// 用途：課程音檔優先播錄音，沒檔才由呼叫端 fallback 到 TTS
// onTime：播放中每一影格回報 (目前秒數, 總長)，給「唸到哪亮到哪」用；播完或被打斷就不再回報
// 🐢 慢速鍵用的錄音播放速度（保留音高）。0.75：孩子聽得清楚、又不到 0.7 的機械感
export const SLOW_CLIP_RATE = 0.75;
// 🐢 慢速鍵用的 TTS 速度（沒有錄音時的備援）
export const SLOW_TTS_RATE = 0.5;

// rate：播放速度（🐢 慢速用 0.7；保留音高，不會變成低沉怪聲）
export function playClip(url: string, onTime?: (t: number, dur: number) => void, rate = 1): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  // 麥克風在聽的時候不播（回 true：呼叫端才不會改用 TTS 補念）
  if (isMicListening()) return Promise.resolve(true);
  stopClip();
  stopOtherChannels('clip');   // Vega 旁白／TTS 先停，避免三個聲音疊在一起
  return new Promise((resolve) => {
    const a = new Audio(url);
    if (rate !== 1) { a.defaultPlaybackRate = rate; a.playbackRate = rate; (a as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true; }
    currentClip = a;
    let done = false;
    // 用 setInterval 而不是 requestAnimationFrame：分頁在背景時 rAF 會整個停掉
    let timer: ReturnType<typeof setInterval> | undefined;
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      if (timer) clearInterval(timer);
      if (currentClip === a) currentClip = null;
      resolve(ok);
    };
    if (onTime) {
      a.onplaying = () => {
        if (timer) clearInterval(timer);
        timer = setInterval(() => {
          if (done || a.paused || !a.duration) return;
          onTime(a.currentTime, a.duration);
        }, 50);
      };
    }
    a.onended = () => finish(true);
    a.onerror = () => finish(false);
    // 被 stopClip() 打斷時算「有播到」，呼叫端才不會又補一次 TTS
    a.onpause = () => { if (!a.ended && a.currentTime === 0) finish(true); };
    a.play().catch(() => finish(false));
  });
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

// 課程單字音檔命名：<slug>.mp3（完整單字）、<slug>-blend.mp3（自然發音拆音）
export function wordSlug(en: string): string {
  return en.toLowerCase().replace(/[^a-z]/g, '');
}

// ── 課文音檔（R2 bucket adventure-audio/lessons/）────────────────
//   L{n}/m{id}/d{i}.mp3   對話（角色各自的聲音）
//   L{n}/m{id}/s{i}.mp3   句型（Benny 帶讀）
//   L{n}/words/{slug}.mp3 單字（同一級去重共用，Polly 念）
//   L{n}/words/{slug}-ex.mp3   單字例句
const LESSON_BASE = 'https://pub-64aaa410cb47427ea27ebe800e54daba.r2.dev/lessons';
// 課文音檔重生替換後瀏覽器仍播舊快取（跟 vega-audio 的 AUDIO_V 同一個坑）。
// 每次大批替換音檔就 +1。
const LESSON_V = '3';

/** 播課文音檔；沒有檔案回 false，呼叫端自行 fallback 到 TTS */
export function playLesson(path: string, onTime?: (t: number, dur: number) => void, rate = 1): Promise<boolean> {
  return playClip(`${LESSON_BASE}/${path}?v=${LESSON_V}`, onTime, rate);
}

export const lessonPath = {
  dialogue: (level: number, missionId: number, i: number) => `L${level}/m${missionId}/d${i + 1}.mp3`,
  sentence: (level: number, missionId: number, i: number) => `L${level}/m${missionId}/s${i + 1}.mp3`,
  word:     (level: number, en: string) => `L${level}/words/${wordSlug(en)}.mp3`,
  example:  (level: number, en: string) => `L${level}/words/${wordSlug(en)}-ex.mp3`,
  talk:     (level: number, missionId: number, i: number) => `L${level}/m${missionId}/t${i + 1}.mp3`,
  spell:    (level: number, en: string) => `L${level}/words/${wordSlug(en)}-spell.mp3`,
  blend:    (level: number, en: string) => `L${level}/words/${wordSlug(en)}-blend.mp3`,
  // 闖關題目的答案句：不在課文句型裡，所以另外錄一份（同一級去重共用）
  quiz:     (level: number, text: string) => `L${level}/quiz/${quizSlug(text)}.mp3`,
  // 字母卡：全站共用（不分級）
  letter:   (c: string, kind: 'capital' | 'lower' | 'word') => `letters/${c.toUpperCase()}-${kind}.mp3`,
};

/** 中文題目錄音檔名：題目原文 UTF-8 的 FNV-1a 32 位元 hex。
 *  必須跟 scripts/gen_zh_questions.py 的 fnv1a() 一致。R2：lessons/zh/<hash>.mp3 */
export function zhSlug(text: string): string {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(text)) {
    h ^= b;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** 播中文題目：先播 Anna Su 預錄（v3），沒有錄音才回 false，呼叫端改用機器語音 */
export function playZhQuestion(text: string): Promise<boolean> {
  return playLesson(`zh/${zhSlug(text)}.mp3`);
}

/** 題目答案當檔名：小寫、非字母數字換底線、去掉頭尾底線。
 *  跟 wordSlug 不同——這裡要保留字間分隔，不然 "a cat" 和 "acat" 會撞在一起。 */
export function quizSlug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60);
}

/** 課文音檔索引：把該課的對話與句型建成「文字 → 檔案路徑」的表，
 *  題目答案是整句時就能找到對應錄音（單字則走 lessonPath.word）。 */
export type LessonAudioIndex = Record<string, string>;

function normText(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function buildLessonAudioIndex(
  level: number,
  missionId: number,
  story: { dialogue: string }[],
  sentences: { en: string }[],
): LessonAudioIndex {
  const idx: LessonAudioIndex = {};
  sentences.forEach((s, i) => { idx[normText(s.en)] = lessonPath.sentence(level, missionId, i); });
  story.forEach((s, i) => { idx[normText(s.dialogue)] = lessonPath.dialogue(level, missionId, i); });
  return idx;
}

/** 先查課文錄音（整句）→ 再查單字錄音 → 都沒有回 null（呼叫端 fallback TTS）*/
export function findLessonAudio(idx: LessonAudioIndex, level: number, text: string): string | null {
  const key = normText(text);
  if (idx[key]) return idx[key];
  if (/^[A-Za-z]+$/.test(text.trim())) return lessonPath.word(level, text.trim());
  // 闖關答案多半不是課文原句（例："Hi, I'm Coco!" 課文只有 "Hi! I'm Finn."），
  // 查不到就試 quiz 錄音；沒檔案 playLesson 會回 false，呼叫端照樣 fallback TTS。
  if (/[A-Za-z]/.test(text) && !/[\u4e00-\u9fff]/.test(text)) return lessonPath.quiz(level, text);
  return null;
}

/** phonicsLetters 這個欄位 L2 以上放的是文法主題（"sight words"、"Can you…?"），
 *  只有像 "Aa" "Bb" 這種才是真的字母卡，要念「大寫/小寫/舉例」。 */
export function isLetterCard(label: string): boolean {
  return /^([A-Za-z])\1$/i.test(label.trim());
}

// 翻書「沙沙」音效：用 Web Audio 合成（不需外部音檔）
let _ac: AudioContext | null = null;
export function playPageFlip() {
  if (typeof window === 'undefined') return;
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    if (!_ac) _ac = new AC();
    const ctx = _ac;
    if (ctx.state === 'suspended') ctx.resume();
    const dur = 0.22;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length); // 衰減白噪音
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.8;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    bp.frequency.setValueAtTime(1800, now);
    bp.frequency.exponentialRampToValueAtTime(4200, now + dur); // 頻率上掃＝翻頁的「沙——」
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.2, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur);
  } catch {
    /* 音效失敗不影響翻頁 */
  }
}

registerAudioChannel('clip', stopClip);
