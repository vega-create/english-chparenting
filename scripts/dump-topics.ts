/**
 * 把主題素材的資料倒成 JSON 給 scripts/gen_topics.py（reportlab）讀：
 *   動詞三態 src/data/verb-forms.ts、節慶教案 src/data/holiday-lessons.ts（含固定教案文字）。
 *
 *   npx tsx scripts/dump-topics.ts   → .cache/topics.json
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { VERB_FORMS, REGULAR_GROUP_INFO, IRREGULAR_GROUP_INFO } from '../src/data/verb-forms';
import { HOLIDAYS, HOLIDAY_SEGMENTS } from '../src/data/holiday-lessons';

mkdirSync('.cache', { recursive: true });
const out = {
  generatedAt: new Date().toISOString(),
  verbs: { list: VERB_FORMS, regularGroups: REGULAR_GROUP_INFO, irregularGroups: IRREGULAR_GROUP_INFO },
  holidays: HOLIDAYS,
  holidaySegments: HOLIDAY_SEGMENTS,
};
writeFileSync('.cache/topics.json', JSON.stringify(out));
console.log(`topics.json: ${VERB_FORMS.length} 個動詞、${HOLIDAYS.length} 個節慶`);
