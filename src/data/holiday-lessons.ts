/**
 * 節慶教案包（下載素材「主題素材・節慶教案」的資料來源）。
 *
 * 第一批 6 個節慶：聖誕節、萬聖節、復活節、感恩節、農曆新年、家人節（母親節＋父親節合併）。
 * 每個節慶一個檔（src/data/holidays/{slug}.ts），這裡只放型別、固定教案文字與清單。
 *
 * 每節慶：單字 10（英中 KK）、句型 6、英文短故事 300–500 字（分 5 段、可分角色唸、附中文）、
 * 口說提示 4、理解問題 3、小測驗 10（fill-blank／match／read，沿用 missions 的 challenges 題型）。
 *
 * 由 scripts/dump-missions.ts 倒進 .cache/topics.json，scripts/gen_topics.py 產 5 份 PDF：
 *   老師教案 2 頁、學生故事讀本 2 頁、學習單 1 頁、考卷 1 頁＋解答、單字閃卡大圖版。
 * 節慶素材不綁週四排程，一上線就全部可下載；配套文章（src/data/blog-posts-holiday-*.ts）的 date 排在節慶前 4 週。
 */
import type { QuizQuestion } from './missions';
import type { LessonSegment } from './lesson-plan-text';
import { CHRISTMAS } from './holidays/christmas';
import { HALLOWEEN } from './holidays/halloween';
import { EASTER } from './holidays/easter';
import { THANKSGIVING } from './holidays/thanksgiving';
import { LUNAR_NEW_YEAR } from './holidays/lunar-new-year';
import { FAMILY_DAY } from './holidays/family-day';

export interface HolidayWord { en: string; zh: string; kk: string }
export interface HolidaySentence { en: string; zh: string }
/** 故事一段：speaker 是「可分角色唸」用的角色名（旁白寫 Narrator） */
export interface StoryParagraph { speaker: string; en: string; zh: string }
export interface Comprehension { q: string; qZh: string; a: string }
/** 考卷題：沿用 challenges 的 type；match 的 options 是「a-b」四組、answer 是正確那一組 */
export type HolidayQuiz = Pick<QuizQuestion, 'type' | 'question' | 'options' | 'answer'>;

export interface HolidayLesson {
  slug: string;          // christmas
  name: string;          // 聖誕節
  nameEn: string;        // Christmas
  emoji: string;
  color: string;         // 標頭色（印刷友善）
  when: string;          // 節慶日期說明，如「12 月 25 日」
  nextDate: string;      // 下一次節慶日 YYYY-MM-DD（文章排程、頁面顯示用）
  grades: string;        // 建議年級，如「小三～小六」
  levels: number[];      // 對應的島（用字難度），如 [5, 6, 7, 8]
  intro: string;         // 一句介紹（下載頁、文章）
  goal: string;          // 任務目標（教案暖身「今天要 {goal}」）
  tip: string;           // 教學提醒（教案第 1 頁）
  words: HolidayWord[];              // 10
  sentences: HolidaySentence[];      // 6
  story: { title: string; titleZh: string; paragraphs: StoryParagraph[] };  // 5 段，300–500 字
  prompts: string[];                 // 口說提示 4 句
  comprehension: Comprehension[];    // 讀本的 3 個理解問題
  quiz: HolidayQuiz[];               // 10 題
  craft: { en: string; zh: string }; // 學習單著色框的題目，如「畫出你的聖誕樹」
  articleSlug: string;               // 配套文章 slug（blog-posts-holiday-{slug}.ts）
}

/**
 * 節慶教案的 50 分鐘五段固定文字（教案體，沿用 lesson-plan-text.ts 的寫法；暖身改用故事）。
 * 故事、單字、句型、口說提示由 gen_topics.py 帶入。
 */
export const HOLIDAY_SEGMENTS: LessonSegment[] = [
  {
    key: 'warmup', title: '暖身', minutes: 5,
    steps: [
      '教師出示本節慶閃卡的前 3 張，提問「這是什麼節？」，學生用中文或英文回答皆可。',
      '教師唸故事第 1 段（第 2 頁有全文），學生聽完說出「聽到哪個字」，不論對錯都先寫上白板。',
      '教師宣布本課任務：「今天要 {goal}」，說明下課前全班一起完成。',
    ],
  },
  {
    key: 'words', title: '單字', minutes: 12,
    steps: [
      '出示閃卡（節慶閃卡大圖版）：教師唸一次，全班跟唸兩次；每字約 1 分鐘。',
      '點 2–3 位學生個別唸，唸對者把閃卡貼上白板；發音只提醒 KK 標示的重音。',
      '閃卡全部貼好後，教師指卡、全班說字，快速一輪；再請學生說出這個字在節慶裡「做什麼用」。',
    ],
  },
  {
    key: 'dialogue', title: '故事與句型', minutes: 18,
    steps: [
      '發故事讀本：教師唸一段、全班跟唸一段，共 5 段；單字出現時指白板上的閃卡。',
      '分角色唸：依讀本標示的角色分組（旁白由教師唸），各組唸自己的台詞，唸完交換角色。',
      '句型替換：教師說中文、全班說英文，六句各做一次；再請 2 位學生用本課單字各造一個新句子。',
    ],
  },
  {
    key: 'game', title: '遊戲', minutes: 10,
    steps: [
      '發學習單：單字配對與句子填空限時 6 分鐘完成，分組互相檢查。',
      '抽 2–3 位學生回答第 2 頁「口說延伸」的問題，用完整句子回答才算完成。',
    ],
  },
  {
    key: 'wrap', title: '收尾', minutes: 5,
    steps: [
      '全班看白板單字唸一遍，教師擦掉一個再唸一遍，擦到剩三個為止。',
      '回到開頭的任務，請一位學生用英文說出今天做到了什麼。',
      '學習單著色框當回家作業；考卷可於下一堂課開始時施測（10 分鐘）。',
    ],
  },
];

export const HOLIDAYS: HolidayLesson[] = [CHRISTMAS, LUNAR_NEW_YEAR, EASTER, FAMILY_DAY, HALLOWEEN, THANKSGIVING];

export function holidayBySlug(slug: string): HolidayLesson | undefined {
  return HOLIDAYS.find(h => h.slug === slug);
}
