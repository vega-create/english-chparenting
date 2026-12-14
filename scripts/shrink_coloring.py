#!/usr/bin/env python3
"""把 public/coloring/*.png（Canva 匯出的 2048px RGB，1–2 MB）轉成 1 位元黑白 PNG（約 60–120 KB）。
線稿只有黑線與白底，二值化不掉品質，repo 與 PDF 都輕很多。重複跑沒關係（已是 1 位元就跳過）。"""
from pathlib import Path
from PIL import Image

d = Path(__file__).resolve().parent.parent / 'public' / 'coloring'
for p in sorted(d.glob('*.png')):
    im = Image.open(p)
    if im.mode == '1':
        continue
    before = p.stat().st_size
    g = im.convert('L').point(lambda v: 255 if v > 160 else 0).convert('1')
    g.save(p, optimize=True)
    print(f'{p.name}: {before / 1e6:.2f} MB → {p.stat().st_size / 1e3:.0f} KB')
