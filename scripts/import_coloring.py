#!/usr/bin/env python3
"""把外部生成的線稿（Artistly 1024px JPEG 等）匯入 public/coloring/{id}.png：
下載 → 放大到 2048px → 二值化（閾值 160）→ 1 位元 PNG。用法：import_coloring.py l2-m3 https://..."""
import sys, io, urllib.request
from pathlib import Path
from PIL import Image

lid, url = sys.argv[1], sys.argv[2]
out = Path(__file__).resolve().parent.parent / 'public' / 'coloring' / f'{lid}.png'
data = urllib.request.urlopen(url, timeout=60).read()
im = Image.open(io.BytesIO(data)).convert('L')
if im.size != (2048, 2048):
    im = im.resize((2048, 2048), Image.LANCZOS)
im.point(lambda v: 255 if v > 160 else 0).convert('1').save(out, optimize=True)
print(f'{out.name}: {len(data)/1e3:.0f} KB → {out.stat().st_size/1e3:.0f} KB')
