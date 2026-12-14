import type { Metadata } from 'next';
import Link from 'next/link';
import RoleCards from '@/components/downloads/RoleCards';
import ItemCard from '@/components/downloads/ItemCard';
import { DOWNLOAD_SCHEDULE } from '@/data/download-schedule';
import { currentWeek, nextWeek, itemsForRole, fmtDate, ROLE_INFO } from '@/lib/downloads';

export const metadata: Metadata = {
  title: '免費下載：英語教案、閃卡、著色圖、回家練習單｜每週四上新',
  description: '冒險英語 240 課的老師教案、課堂音檔、閃卡大圖版、兒童英文著色圖與回家練習單，全部免登入免費下載，每週四上新 12 級各一課。',
  alternates: { canonical: '/downloads' },
};

/** 入口：老師／家長兩張大卡＋本週新上（兩邊各列）＋下週預告 */
export default function DownloadsPage() {
  const w = currentWeek();
  const n = nextWeek();
  return (
    <main className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-black text-gray-800 mb-2">免費下載</h1>
      <p className="text-gray-600 mb-6">印出來就能用的英語素材：老師的教案與音檔、家長的著色圖與練習單。每週四上新，免登入。</p>
      <RoleCards />
      <section className="mt-10">
        <h2 className="text-xl font-black text-purple-800 mb-1">🆕 本週新上</h2>
        {w ? (
          <>
            <p className="text-sm text-gray-500 mb-4">第 {w.week} 週（{fmtDate(w.publishAt)}）：12 個島各第 {w.mission} 課。{n && `下週 ${fmtDate(n.publishAt)} 上第 ${n.mission} 課。`}</p>
            {(['teacher', 'parent'] as const).map(role => {
              const items = itemsForRole(role, { mission: w.mission }).filter(i => i.level <= 4).slice(0, 6);
              return (
                <div key={role} className="mb-6">
                  <h3 className="font-bold text-gray-700 mb-2">{ROLE_INFO[role].heading} <Link href={ROLE_INFO[role].path} className="text-sm font-normal ml-2">全部 →</Link></h3>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {items.map(i => <ItemCard key={i.id} item={i} role={role} isNew showLesson />)}
                  </div>
                </div>
              );
            })}
          </>
        ) : (
          <p className="text-sm text-gray-500">第 1 週素材 {fmtDate(DOWNLOAD_SCHEDULE[0].publishAt)}（週四）上新，之後每週四固定上新 12 級各一課。</p>
        )}
      </section>
      <p className="text-xs text-gray-400 mt-8" id="license">授權：可用於課堂教學與影印，不得販售或上傳到其他平台。下載行為會以匿名方式記錄，用來統計受歡迎的素材，不含任何個人資料。</p>
    </main>
  );
}
