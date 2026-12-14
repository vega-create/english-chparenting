/**
 * 把 src/data/missions.ts 的 MISSIONS 與 courses.ts 的 COURSES 倒成 JSON，
 * 給 scripts/gen_downloads.py（reportlab）與 scripts/build_audio_zips.py 讀。
 * 用 tsx 直接跑 TS，避免用正規表示式解析一萬六千行的資料檔。
 *
 *   npx tsx scripts/dump-missions.ts   → .cache/missions.json
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { MISSIONS } from '../src/data/missions';
import { COURSES, ISLAND_IMAGES } from '../src/data/courses';
import { LESSON_SEGMENT_VARIANTS, ISLAND_TEACHING_TIPS, HOMEWORK_NOTE } from '../src/data/lesson-plan-text';

mkdirSync('.cache', { recursive: true });
const out = {
  generatedAt: new Date().toISOString(),
  lessonPlanText: { segmentVariants: LESSON_SEGMENT_VARIANTS, islandTips: ISLAND_TEACHING_TIPS, homeworkNote: HOMEWORK_NOTE },
  courses: COURSES.map((c) => ({
    level: c.level, slug: c.slug, island: c.island, islandEn: c.islandEn,
    world: c.world, worldEmoji: c.worldEmoji, tag: c.tag, description: c.description,
    phonics: c.phonics ?? null, grammar: c.grammar ?? null, image: ISLAND_IMAGES[c.level] ?? null,
  })),
  missions: MISSIONS.map((m) => ({
    id: m.id, slug: m.slug, level: m.level, title: m.title, titleEn: m.titleEn,
    theme: m.theme, themeEmoji: m.themeEmoji,
    focus: m.focus ?? null, goal: m.goal?.zh ?? null, tip: m.tip?.zh ?? null,
    videoUrl: m.videoUrl ?? null,
    phonicsLetters: m.phonicsLetters,
    words: m.words.map((w) => ({
      en: w.en, zh: w.zh, image: w.image, kk: w.kk ?? '', phonics: w.phonics ?? '',
      phonicsSound: w.phonicsSound ?? '', exampleSentence: w.exampleSentence ?? '', exampleZh: w.exampleZh ?? '',
    })),
    sentences: m.sentences,
    story: m.story.map((s) => ({ characterName: s.characterName, dialogue: s.dialogue, dialogueZh: s.dialogueZh })),
    videoScript: m.videoScript ?? [],
    talkTimePrompts: m.talkTimePrompts,
    challenges: m.challenges.map((q) => ({ type: q.type, question: q.question, options: q.options ?? [], answer: q.answer })),
  })),
};
writeFileSync('.cache/missions.json', JSON.stringify(out));
console.log(`missions.json: ${out.missions.length} 課、${out.courses.length} 島`);
