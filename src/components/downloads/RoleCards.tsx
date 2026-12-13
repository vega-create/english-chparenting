'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { saveRole, savedRole, type SavedRole } from '@/lib/publicEvents';
import { ROLE_INFO } from '@/lib/downloads';

/** 入口頁的兩張大卡；選過的身分記在本機，下次進來提示直接前往 */
export default function RoleCards() {
  const [saved, setSaved] = useState<SavedRole | null>(null);
  useEffect(() => { const restore = () => setSaved(savedRole()); restore(); }, []);
  return (
    <div>
      {saved && (
        <p className="text-sm text-purple-700 bg-purple-50 border border-purple-100 rounded-xl px-4 py-2 mb-4">
          上次你選了「{ROLE_INFO[saved].label}」→ <Link href={ROLE_INFO[saved].path} className="font-bold underline">直接前往{ROLE_INFO[saved].heading}</Link>
        </p>
      )}
      <div className="grid sm:grid-cols-2 gap-4">
        {(['teacher', 'parent'] as const).map(r => (
          <Link key={r} href={ROLE_INFO[r].path} onClick={() => saveRole(r)}
            className={`no-underline rounded-3xl p-6 border-2 shadow-md hover:-translate-y-1 hover:shadow-lg transition ${r === 'teacher' ? 'bg-amber-50 border-amber-200' : 'bg-sky-50 border-sky-200'}`}>
            <div className="text-4xl mb-2">{r === 'teacher' ? '🧑‍🏫' : '👨‍👩‍👧'}</div>
            <h2 className="text-2xl font-black text-gray-800 m-0">{ROLE_INFO[r].label}</h2>
            <p className="text-gray-600 mt-2 mb-0 leading-relaxed">{ROLE_INFO[r].blurb}</p>
            <span className="inline-block mt-4 font-bold text-purple-700">進入{ROLE_INFO[r].heading} →</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
