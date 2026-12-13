'use client';
import { useEffect, useMemo, useState } from 'react';
import ItemCard from './ItemCard';
import { GRADES, gradeToLevels, courseOf, type DownloadItem, type Grade, type Role } from '@/lib/downloads';
import { loadProgress, currentIsland } from '@/lib/missionProgress';
import { COURSES } from '@/data/courses';

const GRADE_KEY = 'ae_teacher_grade';

/**
 * 「本週上新」區塊的個人化（3.2）：
 *   老師：問「你教幾年級」→ 小一二 L1–4／小三四 L5–8／小五六 L9–12，存本機
 *   家長：讀孩子本機進度的所在島，沒有進度就 L1
 * items 是本週 12 級的素材（server 端算好傳進來），這裡只做篩選。
 */
export default function ThisWeekPicker({ role, items, week }: { role: Role; items: DownloadItem[]; week: number }) {
  const [grade, setGrade] = useState<Grade | null>(null);
  const [kidLevel, setKidLevel] = useState<number | null>(null);
  useEffect(() => {
    // 本機資料只能在 client 讀（SSR 沒有 localStorage），所以在 effect 裡補上
    const restore = () => {
      if (role === 'teacher') {
        const g = localStorage.getItem(GRADE_KEY) as Grade | null;
        setGrade(g && GRADES.some(x => x.key === g) ? g : null);
      } else {
        const island = currentIsland(loadProgress());
        setKidLevel(COURSES.find(c => c.island === island)?.level ?? 1);
      }
    };
    restore();
  }, [role]);
  const pick = (g: Grade) => { setGrade(g); try { localStorage.setItem(GRADE_KEY, g); } catch { /* ignore */ } };

  const levels = useMemo(() => role === 'teacher' ? (grade ? gradeToLevels(grade) : null) : (kidLevel ? [kidLevel] : null), [role, grade, kidLevel]);
  const shown = levels ? items.filter(i => levels.includes(i.level)) : items;

  return (
    <div>
      {role === 'teacher' ? (
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <span className="text-sm text-gray-600">你教幾年級？</span>
          {GRADES.map(g => (
            <button key={g.key} onClick={() => pick(g.key)}
              className={`text-sm font-bold px-3 py-1.5 rounded-full border transition ${grade === g.key ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-gray-700 border-gray-300 hover:border-purple-400'}`}>
              {g.label}
            </button>
          ))}
          {grade && <button onClick={() => { setGrade(null); localStorage.removeItem(GRADE_KEY); }} className="text-xs text-gray-400 underline">看全部</button>}
        </div>
      ) : (
        kidLevel && <p className="text-sm text-gray-600 mb-4">孩子目前在 <b>{courseOf(kidLevel).island}</b>，先給你這一島的本週素材。<a href="#all" className="underline ml-1">看全部 12 級</a></p>
      )}
      {shown.length === 0 ? (
        <p className="text-gray-500">本週（第 {week} 週）這個範圍還沒有素材。</p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {shown.map(i => <ItemCard key={i.id} item={i} role={role} isNew showLesson />)}
        </div>
      )}
    </div>
  );
}
