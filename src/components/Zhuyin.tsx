'use client';
import { useEffect, useState } from 'react';
import ZHUYIN from '@/data/zhuyin.json';

// 低級數看不懂國字 → 國字上面標注音（Vega 2026-12-13）。
// 資料由 scripts/gen_zhuyin.py 產生；沒收錄的句子就原樣顯示。
const DATA = ZHUYIN as unknown as Record<string, [string, string | null][]>;
const KEY = 'zhuyin-off';   // 預設開；家長關掉才存

export function isZhuyinOn(): boolean {
  if (typeof window === 'undefined') return true;
  try { return localStorage.getItem(KEY) !== '1'; } catch { return true; }
}
export function setZhuyinOn(on: boolean) {
  try { on ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, '1'); } catch {}
}

/** 讀取注音開關；回傳 [on, toggle]。SSR 先當開，掛載後讀 localStorage */
export function useZhuyin(): [boolean, () => void] {
  const [on, setOn] = useState(true);
  useEffect(() => { setOn(isZhuyinOn()); }, []);
  return [on, () => { const next = !on; setZhuyinOn(next); setOn(next); }];
}

export default function Zhuyin({ text, on = true }: { text: string; on?: boolean }) {
  const segs = on ? DATA[text] : undefined;
  if (!segs) return <>{text}</>;
  return (
    <span className="zhuyin">
      {segs.map(([c, z], i) => z
        ? <ruby key={i}>{c}<rt>{z}</rt></ruby>
        : <span key={i}>{c}</span>)}
    </span>
  );
}
