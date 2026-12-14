import type { MetadataRoute } from 'next';
import { COURSES, WORLDS } from '@/data/courses';
import { ISLANDS } from './adventure-map/island/[slug]/page';
import { MISSIONS } from '@/data/missions';
import { BLOG_POSTS } from '@/data/blog-posts';
import { publishedItems, itemPagePath, islandPagePath, KINDS_FOR_ROLE } from '@/lib/downloads';
import { HOLIDAYS } from '@/data/holiday-lessons';
import { HOLIDAYS_PATH, VERB_FORMS_PATH, holidayPath } from '@/lib/topics';

const BASE = 'https://english.chparenting.com';

// 本站是 output: export 靜態匯出，sitemap 必須宣告為靜態產生
export const dynamic = 'force-static';

/** robots.txt 已宣告 Sitemap: /sitemap.xml，這支負責產出它。 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  // 靜態頁：首頁與主要入口權重最高
  const staticPaths: [string, number][] = [
    ['', 1.0],
    ['/home', 0.9],
    ['/courses', 0.9],
    ['/adventure-map', 0.8],
    ['/blog', 0.8],
    ['/placement', 0.7],
    ['/guide', 0.7],
    ['/parents', 0.7],
    ['/parents/companion', 0.6],
    ['/books', 0.6],
    ['/verbs', 0.6],
    ['/badges', 0.5],
    ['/tasks', 0.5],
    ['/cabin', 0.5],
    ['/games/word-catcher', 0.5],
    ['/games/word-whack', 0.5],
    ['/about', 0.5],
    ['/privacy', 0.3],
  ];

  const entries: MetadataRoute.Sitemap = staticPaths.map(([path, priority]) => ({
    url: `${BASE}${path}`,
    lastModified: now,
    changeFrequency: 'monthly' as const,
    priority,
  }));

  // 12 個關卡頁
  for (const course of COURSES) {
    entries.push({
      url: `${BASE}/courses/${course.slug}`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8,
    });
  }

  // 島嶼頁：slug 是 island/[slug] 自己那組（sound-island、school-road…），
  // 跟課程的 l1-letter-island 那組不一樣。之前這裡直接套課程 slug，
  // 結果 sitemap 送出 12 個 404 給 Google。改成從路由本身的清單拿。
  for (const island of ISLANDS) {
    entries.push({
      url: `${BASE}/adventure-map/island/${island.slug}`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.6,
    });
  }

  // 六大世界頁
  for (const w of WORLDS) {
    entries.push({
      url: `${BASE}/adventure-map/world/${w.levels[0] <= 2 ? 1 : Math.ceil(w.levels[0] / 2)}`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.6,
    });
  }

  // 240 堂課：每課都有影片與逐字稿，是主要的搜尋落地頁
  for (const mission of MISSIONS) {
    const course = COURSES.find(c => c.level === mission.level);
    if (!course) continue;
    entries.push({
      url: `${BASE}/courses/${course.slug}/mission/${mission.id}`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.7,
    });
  }

  // 部落格
  for (const post of BLOG_POSTS) {
    entries.push({
      url: `${BASE}/blog/${post.slug}`,
      lastModified: new Date(post.date),
      changeFrequency: 'yearly',
      priority: 0.6,
    });
  }

  // 下載頁（docs/downloads-plan.md 3.3）：雙入口、島頁、已上新的素材獨立頁；未到 publishAt 的不列
  for (const path of ['/downloads', '/downloads/teachers', '/downloads/parents']) {
    entries.push({ url: `${BASE}${path}`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 });
  }
  for (const role of ['teacher', 'parent'] as const) {
    for (const course of COURSES) {
      entries.push({ url: `${BASE}${islandPagePath(role, course.level)}`, lastModified: now, changeFrequency: 'weekly', priority: 0.6 });
    }
    for (const item of publishedItems()) {
      if (!KINDS_FOR_ROLE[role].includes(item.kind) || (item.kind === 'homework' && role !== 'parent')) continue;
      entries.push({ url: `${BASE}${itemPagePath(item, role)}`, lastModified: new Date(item.publishAt), changeFrequency: 'weekly', priority: 0.7 });
    }
  }

  // 主題素材（不綁排程，一上線就全部列）：動詞三態、節慶總覽、每個節慶一頁
  entries.push({ url: `${BASE}${VERB_FORMS_PATH}`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 });
  entries.push({ url: `${BASE}${HOLIDAYS_PATH}`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 });
  for (const h of HOLIDAYS) {
    entries.push({ url: `${BASE}${holidayPath(h)}`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 });
  }

  return entries;
}
