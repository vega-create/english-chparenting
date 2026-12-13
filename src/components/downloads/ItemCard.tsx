import Link from 'next/link';
import { KIND_INFO, fmtBytes, itemPagePath, missionOf, type DownloadItem, type Role } from '@/lib/downloads';

/** 素材卡：連到獨立頁（不直接給檔案，下載事件在獨立頁記） */
export default function ItemCard({ item, role, isNew, showLesson }: { item: DownloadItem; role: Role; isNew?: boolean; showLesson?: boolean }) {
  const info = KIND_INFO[item.kind];
  const m = missionOf(item);
  return (
    <Link href={itemPagePath(item, role)} className="no-underline bg-white rounded-2xl border border-gray-200 p-4 flex gap-3 hover:border-purple-300 hover:shadow transition">
      <div className="text-3xl leading-none flex-shrink-0">{info.icon}</div>
      <div className="min-w-0">
        <p className="font-bold text-gray-800 m-0 leading-snug">
          {isNew && <span className="inline-block text-[10px] font-black bg-red-500 text-white rounded px-1.5 py-0.5 mr-1 align-middle">NEW</span>}
          {showLesson && m ? `第 ${item.mission} 課 ${m.title}・` : ''}{info.title}
        </p>
        <p className="text-xs text-gray-500 mt-1 mb-0 line-clamp-2">{info.blurb}</p>
        <p className="text-[11px] text-gray-400 mt-1 mb-0">
          {item.external ? `zip・${item.files} 個 mp3` : `PDF・${item.pages} 頁`}・{fmtBytes(item.bytes)}
        </p>
      </div>
    </Link>
  );
}
