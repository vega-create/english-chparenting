'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  loadProgress, completedCount, totalStars, currentIsland, getBadges, currentStreak, type Progress, setPlan, clearPlan, weekStats, planForecast } from '@/lib/missionProgress';
import { WORLDS, COURSES } from '@/data/courses';
import ResearchConsent from '@/components/ResearchConsent';
import PlacementPrompt from '@/components/PlacementPrompt';
import { setStartLevel } from '@/lib/progress';
import LoginNudge from '@/components/LoginNudge';
import KidSwitcher from '@/components/KidSwitcher';
import SyncStatus from '@/components/SyncStatus';

// 家長補給站
const SUPPLY = [
  { t: '陪玩指南', d: '低年級怎麼陪？每天 10 分鐘、三個動作', href: '/parents/companion', img: '/images/parents/card-guide.webp', btn: 'from-purple-500 to-purple-700' },
  { img: '/images/parents/card-guide.webp', t: '使用指南', d: '了解課程特色與使用方式', href: '/guide', btn: 'from-purple-500 to-purple-700' },
  { img: '/images/parents/card-books.webp', t: '推薦書單', d: '精選英文繪本與橋樑書', href: '/books', btn: 'from-green-500 to-green-700' },
  { img: '/images/parents/card-blog.webp', t: '學習攻略', d: '家長必讀的英文學習方法', href: '/blog', btn: 'from-orange-500 to-orange-600' },
  { img: '/images/parents/card-map.webp', t: '學習地圖', d: '看看各島嶼學習重點與對應能力', href: '/adventure-map', btn: 'from-blue-500 to-blue-700' },
  { img: '/images/parents/card-blog.webp', t: '本週下載', d: '著色圖、回家練習單，每週四上新', href: '/downloads/parents', btn: 'from-pink-500 to-rose-600' },
];

/**
 * 家長中心。
 *
 * 只顯示**真的有在記的東西**：完成幾課、幾顆星、連續幾天、走到哪座島。
 * 使用時間與五大能力目前沒有追蹤，就標「即將推出」——寫假數字給家長看是最糟的。
 */
export default function ParentsPage() {
  const [p, setP] = useState<Progress>({ completed: {} });
  useEffect(() => {
    const refresh = () => setP(loadProgress());
    refresh();
    window.addEventListener('ae-mission-progress-change', refresh);
    return () => window.removeEventListener('ae-mission-progress-change', refresh);
  }, []);

  const done = completedCount(p);
  const stars = totalStars(p);
  const streak = currentStreak(p);   // 超過一天沒來就顯示 0，不顯示過期的連續天數
  const island = currentIsland(p);
  const badges = getBadges(p);

  // 目前在哪個世界：用已完成課推最高等級，再回推它屬於哪個世界
  const worldIdx = useMemo(() => {
    let maxLevel = 0;
    for (const key of Object.keys(p.completed)) {
      const c = COURSES.find(x => x.slug === key.split('/')[0]);
      if (c && c.level > maxLevel) maxLevel = c.level;
    }
    const i = WORLDS.findIndex(w => w.levels.includes(maxLevel || 1));
    return i < 0 ? 0 : i;
  }, [p]);

  // 下一個目標：本島還差幾課
  const nextGoal = useMemo(() => {
    const c = COURSES.find(x => x.island === island);
    if (!c) return null;
    const doneHere = Object.keys(p.completed).filter(k => k.startsWith(c.slug + '/')).length;
    const left = 20 - doneHere;
    return left > 0 ? { left, island } : null;
  }, [p, island]);

  const STATS = [
    { img: '/images/parents/stat-lessons.webp', val: done, unit: '', label: '課程完成', note: `總共完成 ${done} 課` },
    { img: '/images/parents/stat-stars.webp', val: stars, unit: '', label: '顆星星', note: `總共獲得 ${stars} 顆` },
    { img: '/images/parents/stat-streak.webp', val: streak, unit: '天', label: '連續學習天數', note: streak > 0 ? '保持下去！' : '今天開始吧！' },
  ];

  return (
    <main className="min-h-screen">

      {/* ===== 主視覺 ===== */}
      <section className="relative w-full overflow-hidden" style={{ aspectRatio: '3 / 2', maxHeight: '380px' }}>
        <img src="/images/parents/hero-center.webp" alt="" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute left-1/2 -translate-x-1/2 top-[8%] w-[88%] max-w-[560px] text-center">
          <div className="rounded-2xl border-4 border-amber-900/70 shadow-xl px-4 py-3"
            style={{ background: 'linear-gradient(#e6c08a,#c99a5c)' }}>
            <p className="m-0 text-amber-900/80 font-black tracking-[0.18em] text-[10px] sm:text-xs">PARENT ADVENTURE CENTER</p>
            <h1 className="m-0 font-black text-amber-950 text-lg sm:text-3xl leading-tight whitespace-nowrap">家長冒險中心</h1>
          </div>
          <p className="inline-block mt-2 rounded-full px-4 py-1.5 font-black text-white text-[11px] sm:text-sm shadow-lg"
            style={{ background: 'linear-gradient(#8b5cf6,#6d28d9)', textShadow: '0 1px 2px rgba(50,20,90,.6)' }}>
            看見孩子的每一步成長，陪伴他勇敢向前冒險！
          </p>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 pb-16">
        {/* ===== 冒險旅程 + 數字 ===== */}
        <section className="-mt-5 relative bg-amber-50/95 backdrop-blur rounded-3xl border-4 border-amber-200 shadow-xl p-3 sm:p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-black text-amber-900 text-base sm:text-lg m-0">孩子的冒險旅程 ⭐</h2>
            <KidSwitcher />
          </div>
          <SyncStatus />
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 flex items-center justify-between gap-0.5 min-w-0">
              {WORLDS.map((w, i) => (
                <div key={w.name} className="flex items-center min-w-0">
                  <div className="text-center min-w-0">
                    <div className="relative">
                      <img src={w.image} alt="" className={`w-10 sm:w-14 mx-auto rounded-full object-cover border-2 ${
                        i === worldIdx ? 'border-orange-400' : 'border-amber-200'} ${i > worldIdx ? 'grayscale opacity-50' : ''}`} />
                      {i === worldIdx && (
                        <span className="absolute -top-2 left-1/2 -translate-x-1/2 bg-orange-500 text-white font-black text-[8px] rounded-full px-1.5 whitespace-nowrap">進行中</span>
                      )}
                    </div>
                    <p className="m-0 font-black text-amber-900 text-[9px] sm:text-[11px] leading-tight mt-1 whitespace-nowrap">{w.name}</p>
                  </div>
                  {i < WORLDS.length - 1 && <span className="text-amber-400 font-black text-xs px-0.5">→</span>}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2 lg:w-[340px] shrink-0">
              {STATS.map(s => (
                <div key={s.label} className="bg-white rounded-2xl border-2 border-amber-200 shadow px-2 py-2 text-center">
                  <img src={s.img} alt="" className="w-7 sm:w-9 mx-auto object-contain" />
                  <p className="m-0 font-black text-gray-800 text-lg sm:text-2xl leading-none">{s.val}<span className="text-xs">{s.unit}</span></p>
                  <p className="m-0 font-black text-gray-600 text-[10px] leading-tight">{s.label}</p>
                  <p className="m-0 text-gray-400 font-bold text-[9px] leading-tight mt-0.5">{s.note}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="grid lg:grid-cols-3 gap-4 mt-5">

          {/* ===== 能力成長花園（還沒有資料，誠實標即將推出）===== */}
          <section className="ae-frame-parchment relative overflow-hidden p-2">
            <h2 className="font-black text-green-800 text-base m-0">🌿 能力成長花園</h2>
            <p className="m-0 text-green-700/70 font-bold text-[11px]">聽、說、讀、寫、字彙五大能力成長狀況</p>
            <ul className="mt-3 mb-0 space-y-1.5 list-none pl-0">
              {['Listening 聽力', 'Speaking 口說', 'Reading 閱讀', 'Writing 寫作', 'Vocabulary 字彙'].map(s => (
                <li key={s} className="flex items-center gap-2">
                  <span className="font-black text-green-900/40 text-xs w-32 shrink-0">{s}</span>
                  <span className="flex gap-0.5">
                    {[0, 1, 2, 3, 4].map(i => <span key={i} className="opacity-25 text-sm">🌱</span>)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="absolute inset-0 bg-white/55 backdrop-blur-[1px] flex flex-col items-center justify-center">
              <p className="m-0 font-black text-green-800 text-sm">即將推出</p>
              <p className="m-0 text-green-700/80 font-bold text-[11px] text-center px-6 mt-1">
                需要先幫每一課標上它主要練哪個能力，<br />才算得出來——不想給你估的數字。
              </p>
            </div>
          </section>

          {/* ===== 學習報告（攤開的書：圖上疊字，框跟圖同比例）===== */}
          <section className="relative w-full lg:self-center" style={{ aspectRatio: '1536 / 1024' }}>
            <img src="/images/ui/frame-book.webp" alt="" className="absolute inset-0 w-full h-full" />
            <div className="absolute left-[13%] right-[13%] top-[10%] bottom-[14%] flex gap-[7%]">
              {/* 左頁：數字 */}
              <div className="flex-1 min-w-0">
                <h2 className="font-black text-amber-900 text-sm sm:text-base m-0 mb-1.5">📖 學習報告</h2>
                <div className="space-y-1">
                  {[
                    ['📗 完成課程', `${done} 課`],
                    ['⭐ 獲得星星', `${stars} 顆`],
                    ['🔥 連續學習', `${streak} 天`],
                    ['🏆 解鎖徽章', `${badges.filter(b => b.got).length} / ${badges.length}`],
                  ].map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between border-b border-amber-900/15 pb-0.5">
                      <span className="font-bold text-amber-950/70 text-[10px] sm:text-xs">{k}</span>
                      <span className="font-black text-amber-900 text-[11px] sm:text-sm">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
              {/* 右頁：下一個目標 */}
              <div className="flex-1 min-w-0 flex flex-col justify-center">
                <p className="m-0 font-black text-amber-800 text-xs sm:text-sm">🚩 下一個目標</p>
                <p className="m-0 text-amber-950/75 font-bold text-[10px] sm:text-xs leading-snug mt-1">
                  {done === 0
                    ? '還沒開始，陪孩子完成第一課吧！'
                    : nextGoal
                      ? `再完成 ${nextGoal.left} 課，就能通關${nextGoal.island}！`
                      : `${island}已經通關，往下一座島出發！`}
                </p>
              </div>
            </div>
          </section>

          {/* ===== 使用時間（沒有追蹤）===== */}
          <section className="ae-frame-parchment relative overflow-hidden p-2">
            <h2 className="font-black text-purple-800 text-base m-0">🕐 健康學習時間</h2>
            <p className="m-0 text-purple-700/70 font-bold text-[11px]">建立好習慣，快樂學習每一天！</p>
            <div className="mt-3 bg-white rounded-xl border border-purple-200 px-3 py-4 text-center">
              <p className="m-0 text-purple-400 font-bold text-[11px]">今天的學習時間</p>
              <p className="m-0 font-black text-purple-300 text-3xl leading-none mt-1">— / — 分鐘</p>
            </div>
            <div className="absolute inset-0 bg-white/55 backdrop-blur-[1px] flex flex-col items-center justify-center">
              <p className="m-0 font-black text-purple-800 text-sm">即將推出</p>
              <p className="m-0 text-purple-700/80 font-bold text-[11px] text-center px-6 mt-1">
                每日時間上限與提醒功能開發中。
              </p>
            </div>
          </section>
        </div>

        {/* ===== 孩子該從哪裡開始 =====
             站上沒有別的地方回答這件事，家長最常問的也是這一題，所以放在家長中心。 */}
        <section className="mt-6 rounded-3xl border-4 border-sky-200 bg-sky-50/80 shadow-lg p-4 sm:p-5">
          <div className="flex items-baseline gap-2 mb-1">
            <h2 className="font-black text-sky-800 text-base sm:text-lg m-0">孩子該從哪裡開始？</h2>
            <p className="m-0 text-gray-500 font-bold text-[11px]">不用先問程度，照下面對一下就好</p>
          </div>
          <div className="grid md:grid-cols-3 gap-3 mt-3">
            {[
              { tag: '完全沒學過', from: 'L1 字母島', why: '從 26 個字母的形狀與聲音開始，先認得字母再談其他。', href: '/courses/l1-letter-island/mission/1', level: 1 },
              { tag: '認得字母，但不會拼', from: 'L2 聲音島', why: '自然發音：看到 c-a-t 能自己拼讀出 cat，是閱讀的關鍵一步。', href: '/courses/l2-sound-island/mission/1', level: 2 },
              { tag: '會拼、也讀得懂短句', from: 'L3 市場街', why: '進入生活單字與句型，開始用英文講日常的事。', href: '/courses/l3-market-street/mission/1', level: 3 },
            ].map(x => (
              <Link key={x.tag} href={x.href} onClick={() => setStartLevel(x.level)} className="no-underline">
                <article className="ae-frame h-full hover:-translate-y-0.5 transition">
                  <p className="m-0 inline-block bg-sky-100 text-sky-700 font-black text-[11px] rounded-full px-2 py-0.5">{x.tag}</p>
                  <p className="m-0 font-black text-gray-800 text-base mt-1.5">從 {x.from} 開始</p>
                  <p className="m-0 text-gray-500 font-bold text-[11px] leading-snug mt-1">{x.why}</p>
                </article>
              </Link>
            ))}
          </div>
          <p className="text-center text-gray-500 font-bold text-[11px] mt-3 mb-0">
            還是不確定？<Link href="/placement" className="text-sky-700 font-black underline">做個起點測驗</Link>，10 題 3 分鐘，系統直接告訴你從哪一課開始。
          </p>
        </section>

        {/* ===== 冒險規則 =====
             家長最常見的三個疑問：進度存哪、為什麼有的島鎖著、獎勵是什麼。
             跟「孩子該從哪裡開始」放一起，家長一頁看完就懂。 */}
        <section className="mt-6 ae-frame-parchment">
          <h2 className="font-black text-amber-900 text-base sm:text-lg m-0 mb-2">冒險規則，三分鐘看懂</h2>
          <div className="grid md:grid-cols-3 gap-3">
            <div>
              <p className="m-0 font-black text-gray-800 text-sm">💾 進度存在哪？</p>
              <p className="m-0 mt-1 text-gray-600 font-bold text-[12px] leading-relaxed">
                不登入也能完整玩，進度存在<strong>這台裝置</strong>（清瀏覽器資料會歸零）。
                家長用 Google 登入後，進度自動備份到雲端，<strong>換手機換平板都接得上</strong>，
                兩邊進度會自動合併、只會變多不會倒退。
              </p>
            </div>
            <div>
              <p className="m-0 font-black text-gray-800 text-sm">🗺️ 島嶼怎麼解鎖？</p>
              <p className="m-0 mt-1 text-gray-600 font-bold text-[12px] leading-relaxed">
                世界一個接一個解鎖：全破前一個世界，下一個才開門。
                如果孩子從 L2 或 L3 起步（上面選起點或做測驗），前面的島會<strong>直接開門並標「已跳過」</strong>——
                不會白拿星星，想回頭玩隨時可以補收集。
              </p>
            </div>
            <div>
              <p className="m-0 font-black text-gray-800 text-sm">⭐ 獎勵有哪些？</p>
              <p className="m-0 mt-1 text-gray-600 font-bold text-[12px] leading-relaxed">
                每課依表現最多 <strong>3 顆星</strong>；完課拿<strong>寶石</strong>；
                累積成就解鎖<strong>徽章</strong>。全部收進「我的小屋」和「成就徽章」頁，
                孩子可以隨時回去看自己的收藏。
              </p>
            </div>
          </div>
        </section>

        {/* ===== 學習計畫（Vega 2026-09-02）===== */}
        <PlanSection />

        {/* ===== 家長補給站 ===== */}
        <section className="mt-6">
          <div className="flex items-baseline gap-2 mb-3">
            <h2 className="font-black text-amber-900 text-base sm:text-lg m-0">家長補給站</h2>
            <p className="m-0 text-gray-500 font-bold text-[11px]">更多資源陪伴孩子，讓學習更有效！</p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {SUPPLY.map(s => (
              <Link key={s.t} href={s.href} className="no-underline">
                <article className="ae-frame h-full text-center hover:-translate-y-0.5 transition">
                  <img src={s.img} alt="" className="w-12 sm:w-16 mx-auto object-contain" />
                  <p className="m-0 font-black text-gray-800 text-[13px] sm:text-sm mt-1">{s.t}</p>
                  <p className="m-0 text-gray-500 font-bold text-[10px] leading-snug mt-0.5">{s.d}</p>
                  <span className={`inline-block mt-2 rounded-full bg-gradient-to-b ${s.btn} text-white font-black text-[10px] px-3 py-1`}>前往查看 →</span>
                </article>
              </Link>
            ))}
          </div>
        </section>

        <div className="max-w-3xl mx-auto mt-6"><LoginNudge /><PlacementPrompt /><ResearchConsent /></div>

        <p className="text-center text-xs text-gray-400 mt-6">本平台完全免費，不需要註冊帳號。</p>
      </div>
    </main>
  );
}


/** 學習計畫：家長設每週幾天、每天幾課 → 本週進度條、預計完成日、落後就鼓勵 */
function PlanSection() {
  const [p, setP] = useState<Progress | null>(null);
  useEffect(() => {
    const refresh = () => setP(loadProgress());
    refresh();
    window.addEventListener('ae-mission-progress-change', refresh);
    return () => window.removeEventListener('ae-mission-progress-change', refresh);
  }, []);
  if (!p) return null;
  const plan = p.plan;
  const w = weekStats(p);
  const f = planForecast(p);
  const pct = w.target ? Math.min(100, Math.round(w.done / w.target * 100)) : 0;
  return (
    <section className="mt-6 rounded-3xl border-4 border-emerald-200 bg-emerald-50/80 shadow-lg p-4 sm:p-5">
      <div className="flex items-baseline gap-2 mb-3">
        <h2 className="font-black text-emerald-800 text-base sm:text-lg m-0">📅 學習計畫</h2>
        <p className="m-0 text-gray-500 font-bold text-[11px]">定個做得到的節奏，孩子沒跟上時地圖會溫柔提醒他</p>
      </div>
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <label className="text-sm font-bold text-gray-700">每週
          <select value={plan?.daysPerWeek ?? 5} onChange={e => setPlan(Number(e.target.value), plan?.lessonsPerDay ?? 1)}
            className="mx-1 rounded-xl border-2 border-emerald-200 bg-white px-2 py-1 font-black">
            {[3, 4, 5, 6, 7].map(n => <option key={n} value={n}>{n}</option>)}
          </select>天
        </label>
        <label className="text-sm font-bold text-gray-700">每天
          <select value={plan?.lessonsPerDay ?? 1} onChange={e => setPlan(plan?.daysPerWeek ?? 5, Number(e.target.value))}
            className="mx-1 rounded-xl border-2 border-emerald-200 bg-white px-2 py-1 font-black">
            {[1, 2, 3].map(n => <option key={n} value={n}>{n}</option>)}
          </select>課
        </label>
        {!plan ? (
          <button onClick={() => setPlan(5, 1)} className="rounded-full bg-emerald-500 text-white text-xs font-black px-4 py-2">啟用計畫</button>
        ) : (
          <button onClick={clearPlan} className="text-xs font-bold text-gray-400 underline">關閉計畫</button>
        )}
      </div>
      {plan && (
        <>
          <div className="flex items-center gap-3 mb-1">
            <div className="flex-1 h-3 rounded-full bg-white border border-emerald-200 overflow-hidden">
              <div className="h-full bg-gradient-to-r from-emerald-400 to-green-500 transition-all" style={{ width: `${pct}%` }} />
            </div>
            <p className="m-0 text-sm font-black text-emerald-800 whitespace-nowrap">本週 {w.done} / {w.target} 課</p>
          </div>
          <p className="m-0 text-sm font-bold text-gray-700">
            {w.done >= w.target ? '🎉 這週目標達成了！多做的都是加分。'
              : w.ahead ? `👍 進度超前，還剩 ${w.daysLeft} 天、${w.gap} 課，很輕鬆。`
              : w.behind ? `💛 到今天應該做到 ${w.expected} 課，目前 ${w.done} 課——不用補，今天做 1 課就好。`
              : `✅ 跟上進度，還剩 ${w.daysLeft} 天、${w.gap} 課。`}
          </p>
          {f && (
            <p className="m-0 mt-2 text-xs font-bold text-gray-500">
              照這個速度：{f.island}剩 {f.leftLevel} 課，約 {f.levelDate} 完成；全部 240 課約 {f.allMonths} 個月（{f.allDate}）。登入的話計畫和進度會跟著孩子同步到其他裝置。
            </p>
          )}
        </>
      )}
    </section>
  );
}
