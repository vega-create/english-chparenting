#!/usr/bin/env python3
"""
課堂音檔打包（docs/downloads-plan.md 2A.3）。

讀 .cache/missions.json，依 src/lib/audio.ts 的 lessonPath 規則組出每課的 R2 公開網址：
    L{n}/m{id}/d{i}.mp3      對話        L{n}/m{id}/s{i}.mp3      句型帶讀
    L{n}/m{id}/t{i}.mp3      口說提示    L{n}/words/{slug}.mp3    單字
    L{n}/words/{slug}-ex.mp3 例句        L{n}/words/{slug}-spell.mp3 拼字
    L{n}/words/{slug}-blend.mp3 自然發音拆讀（音→音節→字；目前只確定 L2 有）
HEAD 檢查哪些存在 → 下載 → zip（附 README.txt：檔名對照、中文、授權）→ wrangler r2 object put 上傳到
    adventure-audio/downloads/L{n}/m{id}-audio.zip
網站只放連結（src/data/audio-zips.json），zip 不進 public/。

    python3 scripts/build_audio_zips.py --only l2/m1 --upload     # 驗證一課
    python3 scripts/build_audio_zips.py --coverage                # 只做全站覆蓋率報表（不下載）
    python3 scripts/build_audio_zips.py --upload                  # 全部 240 課

不綁每日建置：missions.ts 或音檔更新時才手動跑一次。
"""
import argparse
import io
import json
import re
import subprocess
import sys
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / '.cache'
ZIP_DIR = CACHE / 'audio-zips'
MANIFEST = ROOT / 'src' / 'data' / 'audio-zips.json'
REPORT = ROOT / 'docs' / 'audio-coverage.md'
BASE = 'https://pub-64aaa410cb47427ea27ebe800e54daba.r2.dev/lessons'
BUCKET = 'adventure-audio'
PUBLIC = 'https://pub-64aaa410cb47427ea27ebe800e54daba.r2.dev'
LICENSE = '可用於課堂教學與影印，不得販售或上傳到其他平台'
KINDS = ['dialogue', 'sentence', 'talk', 'word', 'example', 'spell', 'blend']
KIND_ZH = {'dialogue': '對話', 'sentence': '句型帶讀', 'talk': '口說提示', 'word': '單字',
           'example': '單字例句', 'spell': '拼字', 'blend': '自然發音拆讀'}


def word_slug(en):  # 跟 audio.ts 的 wordSlug 一致
    return re.sub(r'[^a-z]', '', en.lower())


def plan_files(m):
    """一課要抓的檔案清單：(kind, 路徑, 英文, 中文)。單字同一級去重共用，zip 裡用課內順序。"""
    L, mid = m['level'], m['id']
    out = []
    for i, s in enumerate(m['story'], 1):
        out.append(('dialogue', f'L{L}/m{mid}/d{i}.mp3', s['dialogue'], s['dialogueZh']))
    for i, s in enumerate(m['sentences'], 1):
        out.append(('sentence', f'L{L}/m{mid}/s{i}.mp3', s['en'], s['zh']))
    for i, t in enumerate([t for t in m['talkTimePrompts'] if len(t) >= 3], 1):
        out.append(('talk', f'L{L}/m{mid}/t{i}.mp3', t, ''))
    seen = set()
    for w in m['words']:
        sl = word_slug(w['en'])
        if not sl or sl in seen:
            continue
        seen.add(sl)
        out.append(('word', f'L{L}/words/{sl}.mp3', w['en'], w['zh']))
        out.append(('blend', f'L{L}/words/{sl}-blend.mp3', f"{w['en']}（拆讀）", w['zh']))
        out.append(('spell', f'L{L}/words/{sl}-spell.mp3', f"{w['en']}（拼字）", w['zh']))
        if w['exampleSentence']:
            out.append(('example', f'L{L}/words/{sl}-ex.mp3', w['exampleSentence'], w['exampleZh']))
    return out


_session = requests.Session()


def head_ok(path):
    """只有 404 才算「沒這個檔」。r2.dev 公開網址有速率限制（429），擋到就等一下重試，
    不然整級會被誤報成沒錄音（2026-12-13 第一次跑就中了）。"""
    import time
    for attempt in range(6):
        try:
            r = _session.head(f'{BASE}/{path}', timeout=20, allow_redirects=True)
            if r.status_code == 200:
                return True
            if r.status_code == 404:
                return False
        except requests.RequestException:
            pass
        time.sleep(1.5 * (attempt + 1))
    raise SystemExit(f'HEAD 一直失敗（速率限制？）：{path}')


def fetch(path):
    r = _session.get(f'{BASE}/{path}', timeout=60)
    r.raise_for_status()
    return r.content


def check_mission(m, pool):
    files = plan_files(m)
    oks = list(pool.map(head_ok, [f[1] for f in files]))
    return [(f, ok) for f, ok in zip(files, oks)]


def readme_text(course, m, present, missing):
    lines = [f"冒險英語 {course['island']} 第 {m['id']} 課「{m['title']}」{m['titleEn']} 課堂音檔",
             f"課程頁：https://english.chparenting.com/courses/{course['slug']}/mission/{m['id']}",
             f"授權：{LICENSE}", '',
             '檔名對照（zip 內檔名 → 內容）', '']
    cur = None
    for (kind, path, en, zh), name in present:
        if kind != cur:
            cur = kind
            lines.append(f'■ {KIND_ZH[kind]}')
        lines.append(f'  {name}\t{en}' + (f'　{zh}' if zh else ''))
    if missing:
        lines += ['', '本課沒有錄音的項目（網站上改用機器語音）：']
        for kind, path, en, zh in missing:
            lines.append(f'  {KIND_ZH[kind]}：{en}')
    lines += ['', '音檔為 ElevenLabs 合成語音與 Anna Su 預錄，由冒險英語製作。']
    return '\n'.join(lines) + '\n'


def zip_name(kind, idx, en):
    base = re.sub(r'[^a-z0-9]+', '-', en.lower()).strip('-')[:40] or 'x'
    return f'{idx:02d}-{kind}-{base}.mp3'


def build_zip(course, m, checked, pool):
    present_files = sorted([f for f, ok in checked if ok], key=lambda f: KINDS.index(f[0]))  # zip 內依種類分組編號
    missing = [f for f, ok in checked if not ok]
    if not present_files:
        return None
    present = []
    for i, f in enumerate(present_files, 1):
        present.append((f, zip_name(f[0], i, f[2])))
    blobs = list(pool.map(fetch, [f[1] for f, _ in present]))
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('README.txt', readme_text(course, m, present, missing))
        for (f, name), blob in zip(present, blobs):
            z.writestr(name, blob)
    ZIP_DIR.mkdir(parents=True, exist_ok=True)
    out = ZIP_DIR / f"L{m['level']}-m{m['id']}-audio.zip"
    out.write_bytes(buf.getvalue())
    return out, len(present), missing


def upload(local, key):
    cmd = ['npx', 'wrangler', 'r2', 'object', 'put', f'{BUCKET}/{key}', '--file', str(local),
           '--content-type', 'application/zip', '--content-disposition', f'attachment; filename="{local.name}"', '--remote']
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    if r.returncode != 0:
        print(r.stdout, r.stderr, file=sys.stderr)
        raise SystemExit(f'上傳失敗：{key}')


def coverage_report(courses, rows):
    """rows: [(level, mission, {kind: (have, total)})] → docs/audio-coverage.md"""
    by_level = {}
    for L, mid, kinds in rows:
        agg = by_level.setdefault(L, {k: [0, 0] for k in KINDS})
        for k, (h, t) in kinds.items():
            agg[k][0] += h
            agg[k][1] += t
    lines = ['# 課堂音檔覆蓋率（scripts/build_audio_zips.py --coverage 自動產生）', '',
             '每格是「有錄音／應有檔數」。拆讀（blend）是自然發音「音→音節→字」檔，老師閃卡與聽寫單會用到。', '',
             '| 級 | 島 | ' + ' | '.join(KIND_ZH[k] for k in KINDS) + ' |', '|' + '---|' * (len(KINDS) + 2)]
    for L in sorted(by_level):
        agg = by_level[L]
        cells = []
        for k in KINDS:
            h, t = agg[k]
            pct = f' ({h * 100 // t}%)' if t else ''
            cells.append(f'{h}/{t}{pct}')
        lines.append(f"| L{L} | {courses[L]['island']} | " + ' | '.join(cells) + ' |')
    no_blend = [f'L{L}' for L in sorted(by_level) if by_level[L]['blend'][0] == 0]
    lines += ['', f"沒有任何拆讀音檔的級數：{'、'.join(no_blend) or '無'}", '']
    REPORT.write_text('\n'.join(lines))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', help='只做一課，如 l2/m1')
    ap.add_argument('--coverage', action='store_true', help='只做覆蓋率報表，不下載不打包')
    ap.add_argument('--upload', action='store_true', help='打包後用 wrangler 上傳到 R2')
    ap.add_argument('--workers', type=int, default=6)
    args = ap.parse_args()

    data = json.loads((CACHE / 'missions.json').read_text())
    courses = {c['level']: c for c in data['courses']}
    missions = data['missions']
    if args.only:
        lv, mid = args.only.lower().lstrip('l').split('/m')
        missions = [m for m in missions if m['level'] == int(lv) and m['id'] == int(mid)]

    manifest = {}
    if MANIFEST.exists() and args.only:
        manifest = {i['id']: i for i in json.loads(MANIFEST.read_text())['items']}
    rows = []
    with ThreadPoolExecutor(args.workers) as pool:
        for m in missions:
            course = courses[m['level']]
            checked = check_mission(m, pool)
            kinds = {}
            for (kind, *_), ok in checked:
                h, t = kinds.get(kind, (0, 0))
                kinds[kind] = (h + (1 if ok else 0), t + 1)
            rows.append((m['level'], m['id'], kinds))
            have = sum(1 for _, ok in checked if ok)
            print(f"L{m['level']} m{m['id']:>2} {have:>3}/{len(checked):<3} " +
                  ' '.join(f"{k[:3]}={kinds[k][0]}/{kinds[k][1]}" for k in KINDS if k in kinds))
            if args.coverage:
                continue
            built = build_zip(course, m, checked, pool)
            if not built:
                continue
            out, n, missing = built
            key = f"downloads/L{m['level']}/m{m['id']}-audio.zip"
            if args.upload:
                upload(out, key)
            mid_key = f"l{m['level']}/m{m['id']}"
            manifest[mid_key] = {'id': mid_key, 'level': m['level'], 'mission': m['id'], 'url': f'{PUBLIC}/{key}',
                                 'bytes': out.stat().st_size, 'files': n, 'hasBlend': kinds.get('blend', (0, 0))[0] > 0,
                                 'uploaded': bool(args.upload)}
            print(f"   → {out.name} {out.stat().st_size / 1e6:.1f} MB，{n} 檔" + ('，已上傳' if args.upload else ''))

    if args.coverage and not args.only:
        coverage_report(courses, rows)
        print(f'覆蓋率報表 → {REPORT.relative_to(ROOT)}')
    if not args.coverage and manifest:
        items = sorted(manifest.values(), key=lambda i: (i['level'], i['mission']))
        MANIFEST.write_text(json.dumps({'items': items}, ensure_ascii=False, indent=0) + '\n')
        print(f'清單 → {MANIFEST.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
