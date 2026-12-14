'use client';
import { trackPublic } from '@/lib/publicEvents';
import type { DownloadItem, Role } from '@/lib/downloads';
import { isoWeek } from '@/data/download-schedule';

/** 下載鈕：點了記一筆匿名事件再開檔案（PDF 用 inline 預覽，zip 直接下載） */
export default function DownloadButton({ item, role, from, label, className }: {
  /** 課程素材用 DownloadItem；主題素材（動詞三態、節慶包）沒有 level／mission，kind 也不在 DownloadKind 裡 */
  item: Pick<DownloadItem, 'id' | 'url' | 'external'> & { kind: string; level?: number; mission?: number };
  role: Role; from: string; label?: string; className?: string;
}) {
  const onClick = () => trackPublic({
    kind: 'download', level: item.level, mission: item.mission, item: item.id,
    meta: { role, from, week: isoWeek(new Date().toISOString().slice(0, 10)), kind: item.external ? 'zip' : 'pdf' },
  });
  return (
    <a href={item.url} target="_blank" rel="noopener" onClick={onClick}
      download={item.external ? undefined : item.url.split('/').pop()}
      className={className ?? 'inline-flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white font-bold px-5 py-3 rounded-2xl no-underline transition'}>
      ⬇ {label ?? (item.external ? '下載 zip' : '下載 PDF')}
    </a>
  );
}
