/**
 * 老師教案 PDF 的「固定文字」（docs/downloads-plan.md 2A.1、5.4 #8；規劃見 docs/lesson-plan-text-draft.md）。
 *
 * 一節課 50 分鐘：暖身 5、單字、對話、遊戲、收尾 5，中間三段依級數配時（合計 50）。
 * 寫法是教案體（教師／學生／全班／小組），每段最多 3 步，每步一個動作。
 * 課名、任務目標 {goal}、單字、對話、句型、口說提示由 scripts/gen_downloads.py 帶入，這裡只寫「怎麼帶」。
 *
 * 這個檔案由 scripts/dump-missions.ts 倒進 .cache/missions.json；變體依 level 由 Python 挑選：
 *   L1 → l1、L2 → l2、L3–L6 → default、L7–L12 → grammar
 */

export type SegmentKey = 'warmup' | 'words' | 'dialogue' | 'game' | 'wrap';

export interface LessonSegment {
  key: SegmentKey;
  title: string;      // 段名（表格左欄）
  minutes: number;    // 五段合計 50 分鐘
  steps: string[];    // 固定步驟，每行一句
}

export type SegmentVariant = 'default' | 'l1' | 'l2' | 'grammar';

const WARMUP: LessonSegment = {
  key: 'warmup', title: '暖身', minutes: 5,
  steps: [
    '全班看一次本課影片；沒有投影設備時由教師唸故事對白（第 2 頁有全文）。',
    '教師提問「聽到哪個字？」，學生說出的字不論對錯都先寫上白板。',
    '教師宣布本課任務：「今天要 {goal}」，說明下課前全班一起完成。',
  ],
};

const WRAP: LessonSegment = {
  key: 'wrap', title: '收尾', minutes: 5,
  steps: [
    '全班看白板單字唸一遍，教師擦掉一個再唸一遍，擦到剩三個為止。',
    '回到開頭的任務，請一位學生用英文說出今天做到了什麼。',
    '發回家練習單，提醒帶家長簽名，下堂課開始時收回。',
  ],
};

/** L3–L6 預設：單字 15、對話 15、遊戲 10 */
const DEFAULT: LessonSegment[] = [
  WARMUP,
  {
    key: 'words', title: '單字', minutes: 15,
    steps: [
      '出示閃卡（老師閃卡大圖版）：教師唸一次，全班跟唸兩次；每字約 1 分鐘。',
      '點 2–3 位學生個別唸，唸對者把閃卡貼上白板；發音只提醒右欄標示的自然發音。',
      '閃卡全部貼好後，教師指圖、全班說字，快速一輪；錯的字在這一輪統一唸對。',
    ],
  },
  {
    key: 'dialogue', title: '對話', minutes: 15,
    steps: [
      '教師示範第 2 頁的四行對話，兩個角色用不同聲音；全班分兩邊各演一角，唸完交換。',
      '句型替換：教師說中文、全班說英文；再改成教師說上半句、學生接下半句，六句各做一次。',
      '請 2 組上台演一次，台下學生聽完說出「聽到哪個單字」；有不順的句子教師重唸一次即可。',
    ],
  },
  {
    key: 'game', title: '遊戲', minutes: 10,
    steps: [
      '投影第 2 頁「找一找」字謎，分組搶答；找到一個字並唸對得 1 分，唸錯換下一組。',
      '抽 2–3 位學生回答第 2 頁「口說延伸」的問題，用完整句子回答才算完成。',
    ],
  },
  WRAP,
];

/** L1 字母島：單字 18、字母與字音 12、遊戲 10（對話段改成字母與字音） */
const L1: LessonSegment[] = [
  WARMUP,
  {
    key: 'words', title: '單字', minutes: 18,
    steps: [
      '出示閃卡時大小寫一起看：教師唸一次，全班跟唸兩次，再用手指在空中寫一次字形。',
      '點 2–3 位學生個別唸並比出字形，唸對者把閃卡貼上白板；本級不要求拼字。',
      '閃卡全部貼好後，教師指圖、全班說字，快速一輪。',
    ],
  },
  {
    key: 'dialogue', title: '字母與字音', minutes: 12,
    steps: [
      '教師唸本課字母的「字母音」（不是字母名），全班跟唸三次；配合右欄的自然發音標示。',
      '教師出示本課單字，學生說出開頭是哪個字母；答對者上台在白板圈出該字母。',
      '全班唱一次字母歌，唱到本課字母時拍手。',
    ],
  },
  {
    key: 'game', title: '遊戲', minutes: 10,
    steps: [
      '投影第 2 頁「找一找」字謎，分組搶答；找到一個字並唸對得 1 分。',
      '教師說一個字母音，學生在白板上的閃卡中找出以該音開頭的單字並指出來。',
    ],
  },
  WRAP,
];

/** L2 聲音島：單字 18（拆音合音）、對話 12、遊戲 10 */
const L2: LessonSegment[] = [
  WARMUP,
  {
    key: 'words', title: '單字', minutes: 18,
    steps: [
      '每個字先拆音再合音：教師唸 c‑a‑t，全班合成 cat；教師只示範一次，其餘由學生拆。',
      '播放課堂音檔 zip 裡的 -blend 拆讀音，讓學生聽一次標準版，再點 2–3 位個別拆一次。',
      '唸對者把閃卡貼上白板；全部貼好後教師指圖、全班說字一輪。',
    ],
  },
  {
    key: 'dialogue', title: '對話', minutes: 12,
    steps: [
      '教師示範第 2 頁的四行對話；全班分兩邊各演一角，唸完交換。',
      '句型替換：教師說中文、全班說英文，六句各做一次；本級不上台。',
    ],
  },
  {
    key: 'game', title: '遊戲', minutes: 10,
    steps: [
      '投影第 2 頁「找一找」字謎，分組搶答；找到一個字並「拆音唸出」才得 1 分。',
      '抽 2–3 位學生回答第 2 頁「口說延伸」的問題。',
    ],
  },
  WRAP,
];

/** L7–L12 文法課：單字 12、對話 18（加句型比一比）、遊戲 10 */
const GRAMMAR: LessonSegment[] = [
  WARMUP,
  {
    key: 'words', title: '單字', minutes: 12,
    steps: [
      '出示閃卡：教師唸一次，全班跟唸兩次，只做一輪、不個別點名，時間留給對話段。',
      '教師用每個字各造一句本課句型，全班跟唸；閃卡貼上白板備用。',
    ],
  },
  {
    key: 'dialogue', title: '對話', minutes: 18,
    steps: [
      '教師示範第 2 頁的四行對話；全班分兩邊各演一角，唸完交換；再請 2 組上台演一次。',
      '句型比一比：把本課句型的肯定句、否定句、問句並排寫在白板，學生圈出不一樣的字，教師最後才說規則。',
      '句型替換：教師說中文、學生說英文，六句各做一次；再點 2 位學生各造一個新句子。',
    ],
  },
  {
    key: 'game', title: '遊戲', minutes: 10,
    steps: [
      '投影第 2 頁「找一找」字謎，分組搶答；找到一個字並用它造句才得 1 分。',
      '抽 2–3 位學生回答第 2 頁「口說延伸」的問題，用完整句子回答才算完成。',
    ],
  },
  WRAP,
];

export const LESSON_SEGMENT_VARIANTS: Record<SegmentVariant, LessonSegment[]> = {
  default: DEFAULT, l1: L1, l2: L2, grammar: GRAMMAR,
};

export function segmentVariantFor(level: number): SegmentVariant {
  if (level === 1) return 'l1';
  if (level === 2) return 'l2';
  if (level >= 7) return 'grammar';
  return 'default';
}

/** 12 島的通用教學提醒；沒有 tip 的課（194 課）用它補位。 */
export const ISLAND_TEACHING_TIPS: Record<number, string> = {
  1: '字母島：先字形再字音，寫字不是重點；大小寫一起出示，讓學生用手比字形。',
  2: '聲音島：拆音合音是本島核心，教師示範一次就好，多讓學生開口；唸錯不打斷，段末再一起唸對的。',
  3: '市場街：單字都看得到摸得到，多用教室裡的實物與顏色做替換；可請學生帶一樣東西來。',
  4: '學校路：內容是學生的日常，請他們說「自己的」答案（我的書包、我的老師），不要只照唸。',
  5: '珊瑚灘：句子開始變長，先確定每個字會唸再帶整句；對話段可多留 2 分鐘。',
  6: '燈塔灣：問句與回答成對，用「教師問、全班答、再換學生問」三輪；問對了才換。',
  7: '文法島：文法點用「比一比」帶，三種句型並排寫白板，讓學生自己找不同，教師最後才說規則。',
  8: '問句島：鼓勵學生彼此提問；錯了先不糾正，等對話結束再回頭整理。',
  9: '時間島：時態畫時間線在白板上，配合動作（昨天指後、現在指下、明天指前）。',
  10: '未來島：多用開放式問題（What will you…?），接受各種答案，重點是說得出完整句。',
  11: '挑戰島：單字量大，閃卡分兩輪出示；遊戲段改小組競賽，讓每個人都開口。',
  12: '勝利峰：總複習，重點放流暢度；鼓勵學生用完整句子回答，不要只說單字。',
};

/** 課後作業（固定一句） */
export const HOMEWORK_NOTE = '學生帶「回家練習單」回家，與家長一起完成並簽名；下堂課開始時收回。';
