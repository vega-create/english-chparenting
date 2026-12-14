import Link from 'next/link';
import type { Metadata } from 'next';
import { COURSES, ISLAND_IMAGES } from '@/data/courses';
import { MISSIONS } from '@/data/missions';
import { DOWNLOAD_SCHEDULE, publishAtFor } from '@/data/download-schedule';
import {
  BUILD_DATE, KIND_INFO, KINDS_FOR_ROLE, ROLE_INFO, courseOf, currentWeek, findItem, fmtBytes, fmtDate, isPublished,
  islandPagePath, itemPagePath, itemsForMission, itemsForRole, missionOf, nextWeek, publishedItems, seoDescription, seoTitle,
  type DownloadKind, type Role,
} from '@/lib/downloads';
import ItemCard from './ItemCard';
import ThisWeekPicker from './ThisWeekPicker';
import DownloadButton from './DownloadButton';
import { TopicSection } from './topicPages';

const SITE = 'https://english.chparenting.com';

function Crumbs({ parts }: { parts: [string, string?][] }) {
  return (
    <nav className="text-xs text-gray-500 mb-4">
      <Link href="/downloads" className="no-underline hover:underline">免費下載</Link>
      {parts.map(([label, href], i) => (
        <span key={i}> › {href ? <Link href={href} className="no-underline hover:underline">{label}</Link> : <span className="text-gray-700">{label}</span>}</span>
      ))}
    </nav>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="max-w-5xl mx-auto px-4 py-8" style={{ background: 'transparent' }}>{children}</main>;
}

function WeekBanner({ role }: { role: Role }) {
  const w = currentWeek();
  const n = nextWeek();
  return (
    <p className="text-sm text-gray-600 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2 mb-6">
      {w
        ? <>本週（第 {w.week} 週・{fmtDate(w.publishAt)}）上新：12 個島各第 {w.mission} 課的{role === 'teacher' ? '老師包' : '家長包'}。</>
        : <>第 1 週素材 {fmtDate(DOWNLOAD_SCHEDULE[0].publishAt)}（週四）上新，之後每週四固定上新。</>}
      {n && <> 下週預告：{fmtDate(n.publishAt)} 第 {n.mission} 課。</>}
    </p>
  );
}

// ── 總覽（/downloads/teachers、/downloads/parents）──────────────────────
export function roleMetadata(role: Role): Metadata {
  const r = ROLE_INFO[role];
  const title = role === 'teacher'
    ? '國小英語教案、閃卡、課堂音檔免費下載｜每週四上新'
    : '兒童英文著色圖、回家練習單免費下載｜每週四上新';
  return {
    title, description: `${r.blurb}。240 課素材免登入免費下載，${r.heading}。`,
    alternates: { canonical: r.path },
    openGraph: { title, description: r.blurb, url: `${SITE}${r.path}`, type: 'website' },
  };
}

export function RoleOverview({ role }: { role: Role }) {
  const r = ROLE_INFO[role];
  const w = currentWeek();
  const weekItems = w ? itemsForRole(role, { mission: w.mission }) : [];
  const other: Role = role === 'teacher' ? 'parent' : 'teacher';
  return (
    <Shell>
      <Crumbs parts={[[r.heading]]} />
      <h1 className="text-3xl font-black text-gray-800 mb-2">{r.heading}</h1>
      <p className="text-gray-600 mb-4">{r.blurb}。全部免登入、免費；{KINDS_FOR_ROLE[role].map(k => KIND_INFO[k].title).join('、')}。</p>
      <WeekBanner role={role} />

      {w && (
        <section className="mb-10">
          <h2 className="text-xl font-black text-purple-800 mb-3">🆕 本週上新</h2>
          <ThisWeekPicker role={role} items={weekItems} week={w.week} />
        </section>
      )}

      <TopicSection role={role} />

      <section id="all" className="mb-10">
        <h2 className="text-xl font-black text-purple-800 mb-3">依島嶼瀏覽（12 級 × 20 課）</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {COURSES.map(c => {
            const count = itemsForRole(role, { level: c.level }).length;
            return (
              <Link key={c.slug} href={islandPagePath(role, c.level)} className="no-underline bg-white rounded-2xl border border-gray-200 p-4 flex items-center gap-3 hover:border-purple-300 hover:shadow transition">
                <img src={ISLAND_IMAGES[c.level]} alt="" className="w-14 h-14 object-contain" />
                <div>
                  <p className="font-bold text-gray-800 m-0">L{c.level} {c.island} <span className="text-xs text-gray-400 font-normal">{c.tag}</span></p>
                  <p className="text-xs text-gray-500 mt-0.5 mb-0">{c.world}・{count > 0 ? `已上新 ${count} 份` : '即將上新'}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mb-6">
        <h2 className="text-lg font-black text-gray-800 mb-2">使用說明</h2>
        <ul className="text-sm text-gray-600 space-y-1">
          <li>每份素材都印有 QR，掃了就回到那一課的影片與遊戲。</li>
          <li>授權：可用於課堂教學與影印，不得販售或上傳到其他平台。</li>
          <li>下載行為會以匿名方式記錄，用來統計受歡迎的素材，不含任何個人資料（<Link href="/privacy">隱私權說明</Link>）。</li>
          <li>{role === 'teacher' ? '回家練習單' : '老師教案'}等另一條線的素材在 <Link href={ROLE_INFO[other].path}>{ROLE_INFO[other].heading}</Link>。</li>
        </ul>
      </section>
    </Shell>
  );
}

// ── 島頁（/downloads/teachers/l3-market-street）──────────────────────
export function islandParams() {
  return COURSES.map(c => ({ island: c.slug }));
}

export function islandMetadata(role: Role, slug: string): Metadata {
  const c = COURSES.find(x => x.slug === slug);
  if (!c) return { title: '找不到' };
  const what = role === 'teacher' ? '英語教案、閃卡、課堂音檔' : '英文著色圖、回家練習單';
  const title = `${c.island}（L${c.level}）20 課${what}免費下載`;
  return {
    title, description: `${c.description}。${c.island} 每課的${what}，每週四上新一課。`,
    alternates: { canonical: `${islandPagePath(role, c.level)}` },
    openGraph: { title, url: `${SITE}${islandPagePath(role, c.level)}`, type: 'website' },
  };
}

export function IslandPage({ role, slug }: { role: Role; slug: string }) {
  const c = COURSES.find(x => x.slug === slug);
  if (!c) return <Shell><p>找不到這個島。</p></Shell>;
  const r = ROLE_INFO[role];
  const lessons = MISSIONS.filter(m => m.level === c.level);
  return (
    <Shell>
      <Crumbs parts={[[r.heading, r.path], [c.island]]} />
      <h1 className="text-3xl font-black text-gray-800 mb-1">L{c.level} {c.island} <span className="text-base text-gray-400 font-normal">{c.islandEn}・{c.world}</span></h1>
      <p className="text-gray-600 mb-4">{c.description}。{role === 'teacher' ? '每課：教案、課堂音檔、閃卡、回家練習單。' : '每課：著色圖、回家練習單。'}</p>
      <WeekBanner role={role} />
      <div className="space-y-3">
        {lessons.map(m => {
          const items = itemsForRole(role, { level: c.level, mission: m.id, publishedOnly: false });
          const publishAt = publishAtFor(m.id);
          const live = publishAt ? publishAt <= BUILD_DATE : false;
          const avail = items.filter(isPublished);
          return (
            <div key={m.id} className={`rounded-2xl border p-4 ${live ? 'bg-white border-gray-200' : 'bg-gray-50 border-gray-100'}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                <h2 className="text-lg font-black text-gray-800 m-0">第 {m.id} 課 {m.title} <span className="text-sm text-gray-400 font-normal">{m.titleEn}</span></h2>
                <span className="text-xs text-gray-500">
                  {live ? `已上新・${publishAt && fmtDate(publishAt)}` : publishAt ? `${fmtDate(publishAt)} 上新` : '尚未排程'}
                </span>
              </div>
              <p className="text-xs text-gray-500 mb-3">{m.words.slice(0, 8).map(w => w.en).join('・')}</p>
              {live && avail.length > 0 ? (
                <div className="grid sm:grid-cols-2 gap-2">
                  {avail.map(i => <ItemCard key={i.id} item={i} role={role} isNew={i.publishAt === currentWeek()?.publishAt} />)}
                </div>
              ) : (
                <p className="text-sm text-gray-400 m-0">{live ? '這一課的素材還在製作中。' : '即將上新，先到網站上'}{!live && <Link href={`/courses/${c.slug}/mission/${m.id}`} className="ml-1">玩這一課 →</Link>}</p>
              )}
            </div>
          );
        })}
      </div>
    </Shell>
  );
}

// ── 素材獨立頁（/downloads/teachers/l3-market-street/m5-lesson-plan）──────────────────────
/** 只產已上新的頁（3.3「未上架頁面策略」）；回家練習單只在家長端有獨立頁 */
export function itemParams(role: Role) {
  const ok = (i: { kind: DownloadKind }) => KINDS_FOR_ROLE[role].includes(i.kind) && (i.kind !== 'homework' || role === 'parent');
  let items = publishedItems().filter(ok);
  // output: export 不接受空的 generateStaticParams（第一個週四之前還沒有任何素材上新）：
  // 退回第一份未上新的素材當佔位頁，它不在 sitemap、也沒有任何連結指過去（過關頁本來就可印這一課）。
  if (items.length === 0) items = itemsForRole(role, { publishedOnly: false }).filter(ok).slice(0, 1);
  return items.map(i => ({ island: courseOf(i.level).slug, item: `m${i.mission}-${i.kind}` }));
}

export function itemMetadata(role: Role, slug: string, itemSlug: string): Metadata {
  const item = findItem(role, slug, itemSlug);
  if (!item) return { title: '找不到' };
  const title = seoTitle(item);
  const description = seoDescription(item);
  const url = `${SITE}${itemPagePath(item, role)}`;
  const images = item.preview ? [{ url: item.preview, width: 1200, height: 630, alt: title }] : undefined;
  return {
    title, description,
    alternates: { canonical: itemPagePath(item, role) },
    openGraph: { title, description, url, type: 'article', images },
    twitter: { card: 'summary_large_image', title, description, images: images?.map(i => i.url) },
  };
}

export function ItemPage({ role, slug, itemSlug }: { role: Role; slug: string; itemSlug: string }) {
  const item = findItem(role, slug, itemSlug);
  if (!item) return <Shell><p>找不到這份素材。</p></Shell>;
  const c = courseOf(item.level);
  const m = missionOf(item)!;
  const info = KIND_INFO[item.kind];
  const r = ROLE_INFO[role];
  const siblings = itemsForMission(item.level, item.mission).filter(i => i.id !== item.id && isPublished(i));
  const sameRole = siblings.filter(i => KINDS_FOR_ROLE[role].includes(i.kind));
  const otherRole: Role = role === 'teacher' ? 'parent' : 'teacher';
  const crossRole = siblings.filter(i => KINDS_FOR_ROLE[otherRole].includes(i.kind) && !KINDS_FOR_ROLE[role].includes(i.kind));
  const pageUrl = `${SITE}${itemPagePath(item, role)}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'LearningResource',
    name: seoTitle(item),
    description: seoDescription(item),
    url: pageUrl,
    inLanguage: ['en', 'zh-TW'],
    learningResourceType: info.lrType,
    educationalLevel: c.tag,
    audience: { '@type': 'EducationalAudience', educationalRole: role === 'teacher' ? 'teacher' : 'parent' },
    teaches: m.words.map(w => w.en).join(', '),
    isAccessibleForFree: true,
    license: 'https://english.chparenting.com/downloads#license',
    datePublished: item.publishAt,
    image: item.preview ? `${SITE}${item.preview}` : undefined,
    encoding: { '@type': 'MediaObject', contentUrl: item.external ? item.url : `${SITE}${item.url}`, encodingFormat: item.external ? 'application/zip' : 'application/pdf', contentSize: fmtBytes(item.bytes) },
    isPartOf: { '@type': 'Course', name: `冒險英語 ${c.island}`, url: `${SITE}/courses/${c.slug}` },
    publisher: { '@type': 'Organization', name: 'Adventure English 冒險英語', url: SITE },
  };
  return (
    <Shell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Crumbs parts={[[r.heading, r.path], [c.island, islandPagePath(role, item.level)], [`第 ${item.mission} 課 ${info.short}`]]} />
      <h1 className="text-2xl md:text-3xl font-black text-gray-800 mb-2">{m.title} {info.title}<span className="block text-base text-gray-400 font-normal mt-1">{c.island} 第 {item.mission} 課・{m.titleEn}</span></h1>
      <p className="text-gray-600 mb-4">{info.blurb}。{m.focus ? `本課重點：${m.focus}。` : ''}</p>

      <div className="grid md:grid-cols-5 gap-6 mb-8">
        <div className="md:col-span-3">
          {item.preview && <img src={item.preview} alt={`${m.title} ${info.title} 預覽`} className="w-full rounded-2xl border border-gray-200 shadow-sm" />}
        </div>
        <div className="md:col-span-2 bg-white rounded-2xl border border-gray-200 p-5">
          <p className="text-sm text-gray-500 m-0">{item.external ? `zip・${item.files} 個 mp3` : `PDF・${item.pages} 頁`}・{fmtBytes(item.bytes)}・{fmtDate(item.publishAt)} 上新</p>
          <div className="mt-4"><DownloadButton item={item} role={role} from="downloads-page" /></div>
          <p className="text-xs text-gray-500 mt-4 mb-0" id="license">免登入、免費。可用於課堂教學與影印，不得販售或上傳到其他平台。</p>
          <p className="text-xs text-gray-500 mt-2 mb-0">每份都印有 QR，掃了就回到 <Link href={`/courses/${c.slug}/mission/${item.mission}`}>這一課的網站頁</Link>（影片、遊戲、口說練習）。</p>
        </div>
      </div>

      <section className="mb-8">
        <h2 className="text-lg font-black text-purple-800 mb-2">這一課的單字（{m.words.length} 個）</h2>
        <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1 text-sm text-gray-700 list-none p-0 m-0">
          {m.words.map(w => <li key={w.en} className="flex gap-2"><b>{w.en}</b><span className="text-gray-500">{w.kk}</span><span>{w.zh}</span></li>)}
        </ul>
        <h2 className="text-lg font-black text-purple-800 mt-5 mb-2">句型</h2>
        <ul className="text-sm text-gray-700 space-y-1 list-none p-0 m-0">
          {m.sentences.map(s => <li key={s.en}><b>{s.en}</b> <span className="text-gray-500">{s.zh}</span></li>)}
        </ul>
      </section>

      {(sameRole.length > 0 || crossRole.length > 0) && (
        <section className="mb-8">
          <h2 className="text-lg font-black text-purple-800 mb-2">同一課的其他素材</h2>
          <div className="grid sm:grid-cols-2 gap-2">
            {sameRole.map(i => <ItemCard key={i.id} item={i} role={role} />)}
            {crossRole.map(i => <ItemCard key={i.id} item={i} role={otherRole} />)}
          </div>
        </section>
      )}

      <p className="text-sm text-gray-500">
        下一課：{MISSIONS.find(x => x.level === item.level && x.id === item.mission + 1)?.title ?? '本島完結'}
        {publishAtFor(item.mission + 1) && `（${fmtDate(publishAtFor(item.mission + 1)!)} 上新）`}
        ・<Link href={islandPagePath(role, item.level)}>看 {c.island} 全部 20 課</Link>
      </p>
    </Shell>
  );
}
