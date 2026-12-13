/**
 * 下載素材的查詢層（docs/downloads-plan.md 3.1、3.3、5.4）。
 *
 * 資料來源：
 *   src/data/downloads.json       建置時 scripts/gen_downloads.py 產的 PDF 清單
 *   src/data/audio-zips.json      scripts/build_audio_zips.py 上傳到 R2 的 zip 清單（手動跑）
 *   src/data/download-schedule.ts 20 週 × 12 級的上新日
 *
 * 「上新」只看 NEXT_PUBLIC_BUILD_DATE：未到期的素材不列、不產頁、不進 sitemap。
 * 過關頁例外（MissionComplete）：那一課的練習單永遠可印，因為網址不在公開頁也不進 sitemap。
 */
import manifest from '@/data/downloads.json';
import zips from '@/data/audio-zips.json';
import { COURSES } from '@/data/courses';
import { MISSIONS, type Mission } from '@/data/missions';
import { DOWNLOAD_SCHEDULE, DOWNLOAD_START, publishAtFor } from '@/data/download-schedule';

export type Role = 'teacher' | 'parent';
export type DownloadKind = 'lesson-plan' | 'flashcards-large' | 'homework' | 'coloring' | 'audio-zip';

export interface DownloadItem {
  id: string;            // l3/m5-lesson-plan
  kind: DownloadKind;
  role: Role;            // 素材主要屬於哪條線（決定網址在 teachers/ 還是 parents/ 下）
  level: number;
  mission: number;
  title: string;         // 素材種類名（老師教案＋課堂流程）
  url: string;           // PDF 相對路徑或 zip 的 R2 完整網址
  external: boolean;     // zip 在 R2
  bytes: number;
  pages?: number;
  files?: number;        // zip 內檔數
  preview?: string;      // 1200×630 PNG
  publishAt: string;     // YYYY-MM-DD
}

export const BUILD_DATE: string = process.env.NEXT_PUBLIC_BUILD_DATE || new Date().toISOString().slice(0, 10);

export const KIND_INFO: Record<DownloadKind, { title: string; short: string; blurb: string; icon: string; lrType: string; role: Role }> = {
  'lesson-plan':      { title: '老師教案＋課堂流程', short: '教案', blurb: '2 頁 A4：35 分鐘四段流程、單字句型總表、找一找字謎、口試題', icon: '📋', lrType: 'lesson plan', role: 'teacher' },
  'audio-zip':        { title: '課堂音檔 zip', short: '音檔', blurb: '本課單字、拆讀、例句、對話、句型帶讀的 mp3，附檔名對照表；教室沒網路也能放', icon: '🔊', lrType: 'audio', role: 'teacher' },
  'flashcards-large': { title: '閃卡大圖版', short: '閃卡', blurb: 'A4 橫式一字一張：正面圖＋英文大字、背面中文、KK、例句，雙面列印對摺即可', icon: '🃏', lrType: 'flashcards', role: 'teacher' },
  'homework':         { title: '回家練習單', short: '練習單', blurb: '1 頁 A4：單字表、三句話、四線格、開口任務、家長簽名欄、QR 連回本課', icon: '📝', lrType: 'worksheet', role: 'parent' },
  'coloring':         { title: '著色圖', short: '著色', blurb: '本課代表單字的線稿，下方英文＋中文＋四線格，塗完掃 QR 聽發音', icon: '🖍️', lrType: 'worksheet', role: 'parent' },
};

/** 兩條線各列哪些素材（回家練習單是交會點，兩邊都列） */
export const KINDS_FOR_ROLE: Record<Role, DownloadKind[]> = {
  teacher: ['lesson-plan', 'audio-zip', 'flashcards-large', 'homework'],
  parent: ['coloring', 'homework'],
};

export const ROLE_INFO: Record<Role, { label: string; path: string; heading: string; blurb: string }> = {
  teacher: { label: '我是老師', path: '/downloads/teachers', heading: '老師備課資源', blurb: '每課一份照著上的教案、課堂音檔、閃卡；每週四上新 12 級各一課' },
  parent:  { label: '我是家長', path: '/downloads/parents',  heading: '家長列印素材', blurb: '著色圖、回家練習單；印出來，每天 10 分鐘陪孩子說英文' },
};

/** 老師端年級對應（5.4 #11） */
export type Grade = 'g12' | 'g34' | 'g56';
export const GRADES: { key: Grade; label: string; levels: number[] }[] = [
  { key: 'g12', label: '小一、小二', levels: [1, 2, 3, 4] },
  { key: 'g34', label: '小三、小四', levels: [5, 6, 7, 8] },
  { key: 'g56', label: '小五、小六', levels: [9, 10, 11, 12] },
];
export function gradeToLevels(g: Grade): number[] {
  return GRADES.find(x => x.key === g)?.levels ?? [1, 2, 3, 4];
}

// ── 建清單 ──────────────────────────────────────────────
interface ManifestItem { id: string; kind: string; level: number; mission: number; path: string; pages: number; bytes: number; preview?: string; role: string; title: string }
interface ZipItem { id: string; level: number; mission: number; url: string; bytes: number; files: number; hasBlend: boolean; uploaded: boolean }

function buildAll(): DownloadItem[] {
  const out: DownloadItem[] = [];
  for (const it of (manifest as { items: ManifestItem[] }).items) {
    const publishAt = publishAtFor(it.mission);
    if (!publishAt) continue;
    out.push({ id: it.id, kind: it.kind as DownloadKind, role: it.role as Role, level: it.level, mission: it.mission,
      title: it.title, url: it.path, external: false, bytes: it.bytes, pages: it.pages, preview: it.preview, publishAt });
  }
  for (const z of (zips as { items: ZipItem[] }).items) {
    if (!z.uploaded) continue;
    const publishAt = publishAtFor(z.mission);
    if (!publishAt) continue;
    out.push({ id: `l${z.level}/m${z.mission}-audio-zip`, kind: 'audio-zip', role: 'teacher', level: z.level, mission: z.mission,
      title: KIND_INFO['audio-zip'].title, url: z.url, external: true, bytes: z.bytes, files: z.files, publishAt });
  }
  return out;
}

const ALL: DownloadItem[] = buildAll();

export function isPublished(item: { publishAt: string }): boolean {
  return item.publishAt <= BUILD_DATE;
}

/** 已上新的素材（公開頁與 sitemap 用） */
export function publishedItems(): DownloadItem[] {
  return ALL.filter(isPublished);
}

/** 某課的所有素材，不管有沒有上新（島頁顯示「X 月 X 日上新」、過關頁直接印用） */
export function itemsForMission(level: number, mission: number): DownloadItem[] {
  return ALL.filter(i => i.level === level && i.mission === mission);
}

export function itemsForRole(role: Role, opts: { level?: number; mission?: number; publishedOnly?: boolean } = {}): DownloadItem[] {
  const kinds = KINDS_FOR_ROLE[role];
  return ALL.filter(i => kinds.includes(i.kind)
    && (opts.level === undefined || i.level === opts.level)
    && (opts.mission === undefined || i.mission === opts.mission)
    && (opts.publishedOnly === false || isPublished(i)))
    .sort((a, b) => a.level - b.level || a.mission - b.mission || kinds.indexOf(a.kind) - kinds.indexOf(b.kind));
}

export function findItem(role: Role, courseSlug: string, itemSlug: string): DownloadItem | undefined {
  const course = COURSES.find(c => c.slug === courseSlug);
  if (!course) return undefined;
  const m = itemSlug.match(/^m(\d+)-(.+)$/);
  if (!m) return undefined;
  return ALL.find(i => i.level === course.level && i.mission === Number(m[1]) && i.kind === m[2] && KINDS_FOR_ROLE[role].includes(i.kind));
}

/** 素材獨立頁網址：/downloads/teachers/l3-market-street/m5-lesson-plan。
 *  回家練習單兩邊都列，但獨立頁只有家長端一份（避免重複內容）。 */
export function itemPagePath(item: DownloadItem, role?: Role): string {
  const course = COURSES.find(c => c.level === item.level)!;
  const r: Role = item.kind === 'homework' ? 'parent' : (role ?? item.role);
  return `${ROLE_INFO[r].path}/${course.slug}/m${item.mission}-${item.kind}`;
}

export function islandPagePath(role: Role, level: number): string {
  const course = COURSES.find(c => c.level === level)!;
  return `${ROLE_INFO[role].path}/${course.slug}`;
}

export function missionOf(item: DownloadItem): Mission | undefined {
  return MISSIONS.find(m => m.level === item.level && m.id === item.mission);
}

export function courseOf(level: number) {
  return COURSES.find(c => c.level === level)!;
}

// ── 週 ──────────────────────────────────────────────
/** 建置日期當天已上新的最新一週；MVP 上線前（第一個週四之前）回 undefined */
export function currentWeek() {
  const done = DOWNLOAD_SCHEDULE.filter(w => w.publishAt <= BUILD_DATE);
  return done[done.length - 1];
}
export function nextWeek() {
  return DOWNLOAD_SCHEDULE.find(w => w.publishAt > BUILD_DATE);
}
export { DOWNLOAD_START };

export function fmtDate(d: string): string {
  const [, m, day] = d.split('-');
  return `${Number(m)} 月 ${Number(day)} 日`;
}

export function fmtBytes(n: number): string {
  return n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.round(n / 1e3)} KB`;
}

/** SEO 標題（3.3）：老師端「{課名} 英語教案 PDF 免費下載｜{島名} 第 {n} 課｜35 分鐘課堂流程」 */
export function seoTitle(item: DownloadItem): string {
  const course = courseOf(item.level);
  const m = missionOf(item);
  const name = m?.title ?? '';
  const tail = `${course.island} 第 ${item.mission} 課`;
  switch (item.kind) {
    case 'lesson-plan':      return `${name} 英語教案 PDF 免費下載｜${tail}｜35 分鐘課堂流程`;
    case 'audio-zip':        return `${name} 課堂英語音檔下載（mp3 zip）｜${tail}`;
    case 'flashcards-large': return `${name} 英文單字閃卡 PDF 免費下載｜${tail}｜A4 大圖版`;
    case 'homework':         return `${name} 英文回家練習單 PDF 免費下載｜${tail}`;
    case 'coloring':         return `${name} 英文著色圖 PDF 免費下載｜${tail}`;
  }
}

export function seoDescription(item: DownloadItem): string {
  const m = missionOf(item);
  const words = (m?.words ?? []).slice(0, 8).map(w => `${w.en} ${w.zh}`).join('、');
  const who = item.role === 'teacher' ? '國小英語老師' : '家長';
  return `${KIND_INFO[item.kind].blurb}。單字：${words}。免登入、免費下載，給${who}的冒險英語素材。`;
}
