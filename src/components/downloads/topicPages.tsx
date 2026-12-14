import Link from 'next/link';
import type { Metadata } from 'next';
import { HOLIDAYS, holidayBySlug, type HolidayLesson } from '@/data/holiday-lessons';
import { VERB_FORMS, REGULAR_GROUP_INFO, IRREGULAR_GROUP_INFO, type RegularGroup, type IrregularGroup } from '@/data/verb-forms';
import { BLOG_POSTS } from '@/data/blog-posts';
import { BUILD_DATE, ROLE_INFO, fmtBytes, fmtDate, type Role } from '@/lib/downloads';
import {
  HOLIDAYS_PATH, PARENT_HOLIDAY_KINDS, TOPIC_ICONS, VERB_ARTICLE_SLUG, VERB_FORMS_META, VERB_FORMS_PATH,
  holidayItems, holidayPath, holidaySeoDescription, holidaySeoTitle, holidaysByUpcoming, verbFormItems, type TopicItem,
} from '@/lib/topics';
import DownloadButton from './DownloadButton';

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

/** 主題素材卡：直接給下載鈕（主題素材沒有獨立頁，這一頁就是落地頁） */
function TopicCard({ item, role, from }: { item: TopicItem; role: Role; from: string }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-4 flex gap-3">
      <div className="text-3xl leading-none flex-shrink-0">{TOPIC_ICONS[item.kind] ?? '📄'}</div>
      <div className="min-w-0 flex-1">
        <p className="font-bold text-gray-800 m-0 leading-snug">{item.title}</p>
        <p className="text-xs text-gray-500 mt-1 mb-0">{item.blurb}</p>
        <p className="text-[11px] text-gray-400 mt-1 mb-2">PDF・{item.pages} 頁・{fmtBytes(item.bytes)}</p>
        <DownloadButton item={{ id: item.id, kind: item.kind, url: item.url, external: false }} role={role} from={from}
          className="inline-flex items-center gap-1 bg-purple-600 hover:bg-purple-700 text-white text-sm font-bold px-3 py-1.5 rounded-xl no-underline transition" />
      </div>
    </div>
  );
}

function LicenseNote() {
  return (
    <ul className="text-sm text-gray-600 space-y-1 mt-8">
      <li>免登入、免費。授權：可用於課堂教學與影印，不得販售或上傳到其他平台。</li>
      <li>每一頁都印有 QR，掃了就回到網站聽發音、看更多素材。</li>
      <li>下載行為會以匿名方式記錄，用來統計受歡迎的素材，不含任何個人資料（<Link href="/privacy">隱私權說明</Link>）。</li>
    </ul>
  );
}

function jsonLd(obj: Record<string, unknown>) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(obj) }} />;
}

// ── 老師總覽的「主題素材」區塊 ───────────────────────────────────────
export function TopicSection({ role }: { role: Role }) {
  const upcoming = holidaysByUpcoming(BUILD_DATE).slice(0, 3);
  return (
    <section className="mb-10">
      <h2 className="text-xl font-black text-purple-800 mb-1">{role === 'teacher' ? '📚 主題素材（不分課、隨時可印）' : '📖 節慶故事（讀本與學習單，在家也能唸）'}</h2>
      <p className="text-sm text-gray-500 mb-3">{role === 'teacher' ? '不綁課程進度的教室常備素材，全部已上線。' : '每個節慶一則 300 字英文短故事，附中文對照與單字表；爸媽唸旁白、孩子唸角色。'}</p>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {role === 'teacher' && (
          <Link href={VERB_FORMS_PATH} className="no-underline bg-white rounded-2xl border border-gray-200 p-4 hover:border-purple-300 hover:shadow transition">
            <p className="font-bold text-gray-800 m-0">📊 動詞三態變化表 <span className="text-xs text-gray-400 font-normal">{VERB_FORMS.length} 個動詞</span></p>
            <p className="text-xs text-gray-500 mt-1 mb-0">總表（可貼教室）、學生練習版、小考卷，附 KK 與例句</p>
          </Link>
        )}
        {upcoming.map(h => (
          <Link key={h.slug} href={role === 'teacher' ? holidayPath(h) : `${holidayPath(h)}#parents`} className="no-underline bg-white rounded-2xl border border-gray-200 p-4 hover:border-purple-300 hover:shadow transition">
            <p className="font-bold text-gray-800 m-0">{h.emoji} {h.name} <span className="text-xs text-gray-400 font-normal">{h.grades}</span></p>
            <p className="text-xs text-gray-500 mt-1 mb-0">{role === 'teacher' ? '教案、故事讀本、學習單、考卷、閃卡' : `故事《${h.story.title}》讀本與學習單`}</p>
          </Link>
        ))}
        <Link href={HOLIDAYS_PATH} className="no-underline bg-purple-50 rounded-2xl border border-purple-100 p-4 hover:border-purple-300 hover:shadow transition flex items-center">
          <p className="font-bold text-purple-800 m-0">全部 {HOLIDAYS.length} 個節慶 →</p>
        </Link>
      </div>
    </section>
  );
}

// ── /downloads/teachers/verb-forms ───────────────────────────────────────
export function verbFormsMetadata(): Metadata {
  const items = verbFormItems();
  const img = items[0]?.preview;
  return {
    title: VERB_FORMS_META.title, description: VERB_FORMS_META.description,
    alternates: { canonical: VERB_FORMS_PATH },
    openGraph: { title: VERB_FORMS_META.title, description: VERB_FORMS_META.description, url: `${SITE}${VERB_FORMS_PATH}`, type: 'article', images: img ? [{ url: img, width: 1200, height: 630 }] : undefined },
    twitter: { card: 'summary_large_image', title: VERB_FORMS_META.title, description: VERB_FORMS_META.description, images: img ? [img] : undefined },
  };
}

export function VerbFormsPage() {
  const items = verbFormItems();
  const reg = VERB_FORMS.filter(v => v.regular);
  const irr = VERB_FORMS.filter(v => !v.regular);
  const article = BLOG_POSTS.find(p => p.slug === VERB_ARTICLE_SLUG);
  const r = ROLE_INFO.teacher;
  const ld = {
    '@context': 'https://schema.org', '@type': 'LearningResource',
    name: VERB_FORMS_META.title, description: VERB_FORMS_META.description, url: `${SITE}${VERB_FORMS_PATH}`,
    inLanguage: ['en', 'zh-TW'], learningResourceType: 'chart', educationalLevel: '國小三～六年級',
    audience: { '@type': 'EducationalAudience', educationalRole: 'teacher' },
    teaches: 'English verb forms: base, past simple, past participle',
    isAccessibleForFree: true, license: `${SITE}/downloads#license`,
    image: items[0]?.preview ? `${SITE}${items[0].preview}` : undefined,
    hasPart: items.map(i => ({ '@type': 'LearningResource', name: i.title, learningResourceType: i.lrType,
      encoding: { '@type': 'MediaObject', contentUrl: `${SITE}${i.url}`, encodingFormat: 'application/pdf', contentSize: fmtBytes(i.bytes) } })),
    publisher: { '@type': 'Organization', name: 'Adventure English 冒險英語', url: SITE },
  };
  return (
    <Shell>
      {jsonLd(ld)}
      <Crumbs parts={[[r.heading, r.path], ['動詞三態變化表']]} />
      <h1 className="text-2xl md:text-3xl font-black text-gray-800 mb-2">國小常用動詞三態變化表<span className="block text-base text-gray-400 font-normal mt-1">Verb Forms Chart・{VERB_FORMS.length} 個動詞・規則 {reg.length}／不規則 {irr.length}</span></h1>
      <p className="text-gray-600 mb-6">原形、過去式、過去分詞三欄，附中文、KK 音標與現在式／過去式對照例句。總表可貼教室，練習版與考卷給學生，都附解答。{article && <>怎麼教、怎麼背，看配套文章 <Link href={`/blog/${article.slug}`}>{article.title}</Link>。</>}</p>

      <div className="grid md:grid-cols-5 gap-6 mb-8">
        <div className="md:col-span-3">
          {items[0]?.preview && <img src={items[0].preview} alt="動詞三態總表預覽" className="w-full rounded-2xl border border-gray-200 shadow-sm" />}
        </div>
        <div className="md:col-span-2 space-y-3">
          {items.map(i => <TopicCard key={i.id} item={i} role="teacher" from="verb-forms-page" />)}
        </div>
      </div>

      <section className="mb-8">
        <h2 className="text-lg font-black text-purple-800 mb-2">不規則動詞怎麼分組</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          {(Object.keys(IRREGULAR_GROUP_INFO) as IrregularGroup[]).map(g => {
            const info = IRREGULAR_GROUP_INFO[g];
            const vs = irr.filter(v => v.group === g);
            return (
              <div key={g} className="bg-white rounded-2xl border border-gray-200 p-4">
                <p className="font-bold text-gray-800 m-0">{info.title} <span className="text-xs text-gray-400 font-normal">{vs.length} 個</span></p>
                <p className="text-xs text-gray-500 mt-1 mb-2">{info.hint}</p>
                <p className="text-sm text-gray-700 m-0">{vs.map(v => `${v.base}–${v.past}–${v.pp}`).join('、')}</p>
              </div>
            );
          })}
        </div>
        <h2 className="text-lg font-black text-purple-800 mt-6 mb-2">規則動詞的四種拼法</h2>
        <ul className="text-sm text-gray-700 space-y-1 list-none p-0 m-0">
          {(Object.keys(REGULAR_GROUP_INFO) as RegularGroup[]).map(g => (
            <li key={g}><b>{REGULAR_GROUP_INFO[g].title}</b>　{REGULAR_GROUP_INFO[g].rule}　<span className="text-gray-500">{reg.filter(v => v.group === g).map(v => v.base).join('、')}</span></li>
          ))}
        </ul>
      </section>

      <section className="mb-8">
        <h2 className="text-lg font-black text-purple-800 mb-2">全部 {VERB_FORMS.length} 個動詞</h2>
        <div className="overflow-x-auto">
          <table className="text-sm w-full">
            <thead><tr className="text-left text-gray-500"><th className="pr-3 py-1">原形</th><th className="pr-3">過去式</th><th className="pr-3">過去分詞</th><th className="pr-3">中文</th><th>KK</th></tr></thead>
            <tbody>
              {VERB_FORMS.map(v => (
                <tr key={v.base} className="border-t border-gray-100">
                  <td className="pr-3 py-1 font-bold">{v.base}</td><td className="pr-3">{v.past}</td><td className="pr-3">{v.pp}</td><td className="pr-3 text-gray-600">{v.zh}</td><td className="text-gray-400 whitespace-nowrap">{v.kk.join(' ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-gray-500 mt-3">想聽發音：<Link href="/verbs">動詞三態查詢頁</Link>（228 個動詞，可按等級篩選、點喇叭聽三態）。相關課程：<Link href="/courses/l9-time-travel-path">L9 時光道</Link>（過去式、完成式）。</p>
      </section>
      <LicenseNote />
    </Shell>
  );
}

// ── /downloads/teachers/holidays ───────────────────────────────────────
export function holidaysMetadata(): Metadata {
  const title = `節慶英語教案 PDF 免費下載｜${HOLIDAYS.map(h => h.name.split('（')[0]).join('、')}｜故事讀本、學習單、考卷`;
  const description = `${HOLIDAYS.length} 個節慶教案包：每個節慶 10 個單字、6 句句型、一則 300 字英文短故事（可分角色唸、附中文）、50 分鐘教案、學習單、考卷＋解答、單字閃卡。不綁進度、隨時可印，免登入免費下載。`;
  return { title, description, alternates: { canonical: HOLIDAYS_PATH }, openGraph: { title, description, url: `${SITE}${HOLIDAYS_PATH}`, type: 'website' } };
}

export function HolidaysPage() {
  const r = ROLE_INFO.teacher;
  const list = holidaysByUpcoming(BUILD_DATE);
  const ld = {
    '@context': 'https://schema.org', '@type': 'ItemList', name: '節慶英語教案包',
    itemListElement: list.map((h, i) => ({ '@type': 'ListItem', position: i + 1, name: holidaySeoTitle(h), url: `${SITE}${holidayPath(h)}` })),
  };
  return (
    <Shell>
      {jsonLd(ld)}
      <Crumbs parts={[[r.heading, r.path], ['節慶教案']]} />
      <h1 className="text-2xl md:text-3xl font-black text-gray-800 mb-2">節慶英語教案包<span className="block text-base text-gray-400 font-normal mt-1">{HOLIDAYS.length} 個節慶・每個 5 份 PDF・不綁進度，隨時可印</span></h1>
      <p className="text-gray-600 mb-6">每個節慶一套：老師教案（50 分鐘五段）、學生故事讀本（300 字英文短故事、分角色唸、中文對照）、學習單、考卷＋解答、單字閃卡大圖版。年級不同、用字難度也不同，依建議年級挑。</p>
      <div className="grid sm:grid-cols-2 gap-4">
        {list.map(h => {
          const items = holidayItems(h.slug);
          const article = BLOG_POSTS.find(p => p.slug === h.articleSlug);
          return (
            <Link key={h.slug} href={holidayPath(h)} className="no-underline bg-white rounded-2xl border border-gray-200 p-5 hover:border-purple-300 hover:shadow transition">
              <p className="text-3xl m-0">{h.emoji}</p>
              <h2 className="text-xl font-black text-gray-800 mt-2 mb-1">{h.name} <span className="text-sm text-gray-400 font-normal">{h.nameEn}</span></h2>
              <p className="text-xs text-gray-500 m-0">{h.when}・{h.grades}</p>
              <p className="text-sm text-gray-600 mt-2 mb-2">{h.intro}</p>
              <p className="text-xs text-gray-500 m-0">故事《{h.story.title}》・{items.length} 份 PDF{article ? '・附教學文章' : ''}</p>
            </Link>
          );
        })}
      </div>
      <p className="text-sm text-gray-500 mt-6">家長版：讀本與學習單在家也能印，入口在 <Link href={ROLE_INFO.parent.path}>{ROLE_INFO.parent.heading}</Link>。</p>
      <LicenseNote />
    </Shell>
  );
}

// ── /downloads/teachers/holidays/[slug] ───────────────────────────────────────
export function holidayParams() {
  return HOLIDAYS.map(h => ({ slug: h.slug }));
}

export function holidayMetadata(slug: string): Metadata {
  const h = holidayBySlug(slug);
  if (!h) return { title: '找不到' };
  const title = holidaySeoTitle(h);
  const description = holidaySeoDescription(h);
  const items = holidayItems(slug);
  const img = items.find(i => i.kind === 'reader')?.preview ?? items[0]?.preview;
  return {
    title, description, alternates: { canonical: holidayPath(h) },
    openGraph: { title, description, url: `${SITE}${holidayPath(h)}`, type: 'article', images: img ? [{ url: img, width: 1200, height: 630 }] : undefined },
    twitter: { card: 'summary_large_image', title, description, images: img ? [img] : undefined },
  };
}

export function HolidayPage({ slug }: { slug: string }) {
  const h = holidayBySlug(slug);
  if (!h) return <Shell><p>找不到這個節慶。</p></Shell>;
  const items = holidayItems(slug);
  const teacherItems = items.filter(i => !PARENT_HOLIDAY_KINDS.includes(i.kind));
  const parentItems = items.filter(i => PARENT_HOLIDAY_KINDS.includes(i.kind));
  const article = BLOG_POSTS.find(p => p.slug === h.articleSlug);
  const r = ROLE_INFO.teacher;
  const others = HOLIDAYS.filter(x => x.slug !== slug);
  const ld = {
    '@context': 'https://schema.org', '@type': 'LearningResource',
    name: holidaySeoTitle(h), description: holidaySeoDescription(h), url: `${SITE}${holidayPath(h)}`,
    inLanguage: ['en', 'zh-TW'], learningResourceType: 'lesson plan', educationalLevel: h.grades,
    audience: { '@type': 'EducationalAudience', educationalRole: 'teacher' },
    teaches: h.words.map(w => w.en).join(', '), about: h.nameEn,
    isAccessibleForFree: true, license: `${SITE}/downloads#license`,
    image: items[0]?.preview ? `${SITE}${items[0].preview}` : undefined,
    hasPart: items.map(i => ({ '@type': 'LearningResource', name: `${h.name} ${i.title}`, learningResourceType: i.lrType,
      encoding: { '@type': 'MediaObject', contentUrl: `${SITE}${i.url}`, encodingFormat: 'application/pdf', contentSize: fmtBytes(i.bytes) } })),
    publisher: { '@type': 'Organization', name: 'Adventure English 冒險英語', url: SITE },
  };
  return (
    <Shell>
      {jsonLd(ld)}
      <Crumbs parts={[[r.heading, r.path], ['節慶教案', HOLIDAYS_PATH], [h.name]]} />
      <h1 className="text-2xl md:text-3xl font-black text-gray-800 mb-2">{h.emoji} {h.name} 英語教案包<span className="block text-base text-gray-400 font-normal mt-1">{h.nameEn}・{h.when}・建議 {h.grades}</span></h1>
      <p className="text-gray-600 mb-6">{h.intro}。{article ? <>怎麼帶這堂課，看 <Link href={`/blog/${article.slug}`}>{article.title}</Link>。</> : <>配套教學文章將於 {fmtDate(articleDateFor(h))} 上線。</>}</p>

      <div className="grid md:grid-cols-5 gap-6 mb-8">
        <div className="md:col-span-3">
          {items.find(i => i.kind === 'reader')?.preview && <img src={items.find(i => i.kind === 'reader')!.preview} alt={`${h.name} 故事讀本預覽`} className="w-full rounded-2xl border border-gray-200 shadow-sm" />}
          <section className="mt-6">
            <h2 className="text-lg font-black text-purple-800 mb-2">故事：{h.story.title} <span className="text-sm text-gray-400 font-normal">{h.story.titleZh}</span></h2>
            <p className="text-sm text-gray-500 mb-2">分 5 段，角色：{Array.from(new Set(h.story.paragraphs.map(p => p.speaker))).join('、')}。第 1 段試讀：</p>
            <blockquote className="text-sm text-gray-700 bg-gray-50 rounded-xl p-4 m-0">
              <p className="m-0">{h.story.paragraphs[0].en}</p>
              <p className="m-0 mt-2 text-gray-500">{h.story.paragraphs[0].zh}</p>
            </blockquote>
          </section>
        </div>
        <div className="md:col-span-2 space-y-3">
          <h2 className="text-base font-black text-gray-700 m-0">老師用（{teacherItems.length} 份）</h2>
          {teacherItems.map(i => <TopicCard key={i.id} item={i} role="teacher" from="holiday-page" />)}
          <h2 id="parents" className="text-base font-black text-gray-700 mt-4 mb-0">學生與家長用（{parentItems.length} 份）</h2>
          {parentItems.map(i => <TopicCard key={i.id} item={i} role="parent" from="holiday-page" />)}
        </div>
      </div>

      <section className="mb-8">
        <h2 className="text-lg font-black text-purple-800 mb-2">單字（{h.words.length} 個）</h2>
        <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1 text-sm text-gray-700 list-none p-0 m-0">
          {h.words.map(w => <li key={w.en} className="flex gap-2"><b>{w.en}</b><span className="text-gray-500">{w.kk}</span><span>{w.zh}</span></li>)}
        </ul>
        <h2 className="text-lg font-black text-purple-800 mt-5 mb-2">句型（{h.sentences.length} 句）</h2>
        <ul className="text-sm text-gray-700 space-y-1 list-none p-0 m-0">
          {h.sentences.map(s => <li key={s.en}><b>{s.en}</b> <span className="text-gray-500">{s.zh}</span></li>)}
        </ul>
        <h2 className="text-lg font-black text-purple-800 mt-5 mb-2">口說提示</h2>
        <ul className="text-sm text-gray-700 space-y-1 list-none p-0 m-0">
          {h.prompts.map(p => <li key={p}>• {p}</li>)}
        </ul>
      </section>

      <section className="mb-6">
        <h2 className="text-lg font-black text-purple-800 mb-2">其他節慶</h2>
        <div className="flex flex-wrap gap-2">
          {others.map(o => <Link key={o.slug} href={holidayPath(o)} className="no-underline text-sm bg-white border border-gray-200 rounded-full px-3 py-1 hover:border-purple-300">{o.emoji} {o.name}</Link>)}
        </div>
      </section>
      <LicenseNote />
    </Shell>
  );
}

/** 配套文章的上線日：節慶前 4 週（文章本身的 date 才是真正的排程，這裡只給未上線時的提示） */
function articleDateFor(h: HolidayLesson): string {
  const d = new Date(h.nextDate + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - 28);
  return d.toISOString().slice(0, 10);
}
