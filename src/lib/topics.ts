/**
 * 主題素材的查詢層：動詞三態表、節慶教案包（不綁週四排程，一上線全部可下載）。
 *
 * 資料來源：
 *   src/data/topic-downloads.json  建置時 scripts/gen_topics.py 產的 PDF 清單
 *   src/data/verb-forms.ts          動詞三態資料
 *   src/data/holiday-lessons.ts     節慶教案資料
 */
import manifest from '@/data/topic-downloads.json';
import { HOLIDAYS, type HolidayLesson } from '@/data/holiday-lessons';
import { VERB_FORMS } from '@/data/verb-forms';

export interface TopicItem {
  id: string;            // verb-forms/chart、holiday/christmas/reader
  topic: 'verb-forms' | 'holiday';
  holiday?: string;      // 節慶 slug
  kind: string;          // chart / practice / quiz / lesson-plan / reader / worksheet / flashcards
  url: string;
  bytes: number;
  pages: number;
  preview: string;
  title: string;         // 動詞三態總表、學生故事讀本…
  lrType: string;        // schema.org learningResourceType
  blurb: string;
}

interface ManifestItem { id: string; topic: string; holiday?: string; kind: string; path: string; pages: number; bytes: number; preview: string; title: string; type: string; blurb: string }

const ALL: TopicItem[] = (manifest as { items: ManifestItem[] }).items.map(it => ({
  id: it.id, topic: it.topic as TopicItem['topic'], holiday: it.holiday, kind: it.kind, url: it.path, bytes: it.bytes,
  pages: it.pages, preview: it.preview, title: it.title, lrType: it.type, blurb: it.blurb,
}));

export const TOPIC_ICONS: Record<string, string> = {
  chart: '📊', practice: '✏️', quiz: '📝', 'lesson-plan': '📋', reader: '📖', worksheet: '🧩', flashcards: '🃏',
};

/** 節慶包裡家長也能印的兩份（讀本、學習單） */
export const PARENT_HOLIDAY_KINDS = ['reader', 'worksheet'];

export const VERB_FORMS_PATH = '/downloads/teachers/verb-forms';
export const HOLIDAYS_PATH = '/downloads/teachers/holidays';
export const VERB_ARTICLE_SLUG = 'how-to-teach-english-verb-forms-elementary';

export function verbFormItems(): TopicItem[] {
  return ALL.filter(i => i.topic === 'verb-forms');
}
export function holidayItems(slug: string): TopicItem[] {
  return ALL.filter(i => i.topic === 'holiday' && i.holiday === slug);
}
export function holidayPath(h: Pick<HolidayLesson, 'slug'>): string {
  return `${HOLIDAYS_PATH}/${h.slug}`;
}
export function allTopicItems(): TopicItem[] {
  return ALL;
}

/** 節慶依「下一次節慶日」排序（最近的在前），讓總覽頁先列即將到來的 */
export function holidaysByUpcoming(buildDate: string): HolidayLesson[] {
  return [...HOLIDAYS].sort((a, b) => {
    const da = a.nextDate < buildDate ? a.nextDate.replace(/^\d{4}/, y => String(Number(y) + 1)) : a.nextDate;
    const db = b.nextDate < buildDate ? b.nextDate.replace(/^\d{4}/, y => String(Number(y) + 1)) : b.nextDate;
    return da < db ? -1 : 1;
  });
}

export const VERB_FORMS_META = {
  title: '動詞三態變化表 PDF 免費下載｜國小常用 ' + VERB_FORMS.length + ' 個動詞・總表、練習單、小考卷',
  description: `國小英文動詞三態（原形、過去式、過去分詞）總表：規則 ${VERB_FORMS.filter(v => v.regular).length} 個、不規則 ${VERB_FORMS.filter(v => !v.regular).length} 個，附 KK 音標與例句；另有學生練習版（三態填空、看中文寫三態、句子改過去式）與 20 題小考卷，都附解答。免登入免費下載，可貼教室、可影印。`,
};

export function holidaySeoTitle(h: HolidayLesson): string {
  return `${h.name} 英語教案 PDF 免費下載｜故事讀本、學習單、考卷、閃卡｜${h.grades}`;
}
export function holidaySeoDescription(h: HolidayLesson): string {
  return `${h.intro}。老師教案 50 分鐘五段流程、學生故事讀本《${h.story.title}》、學習單、考卷＋解答、單字閃卡大圖版，共 5 份 PDF。單字：${h.words.slice(0, 8).map(w => `${w.en} ${w.zh}`).join('、')}。免登入免費下載，可用於課堂教學與影印。`;
}
