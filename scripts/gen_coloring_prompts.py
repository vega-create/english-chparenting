#!/usr/bin/env python3
"""
著色圖提示詞清單（docs/downloads-plan.md 2B.8，5.4 #9：AI 批次生圖，先做 L1–L4 共 80 張）。

每課挑 1–2 個代表單字（優先有去背圖、是具體名詞的字），產出：
    .cache/coloring-prompts.json   給批次生圖腳本讀（id、level、mission、words、prompt、out）
    docs/coloring-prompts.md       給 Vega 看／抽查用的清單

生出來的線稿放 public/coloring/l{n}-m{id}.png（白底、黑線、建議 1024×1024 以上），
gen_downloads.py 看到檔案就會把它排進著色圖 PDF；沒有檔的課不產。

    python3 scripts/gen_coloring_prompts.py            # L1–L4
    python3 scripts/gen_coloring_prompts.py --levels 1-12
"""
import argparse
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / '.cache'
OUT_MD = ROOT / 'docs' / 'coloring-prompts.md'
WORDS_IMG = ROOT / 'public' / 'words'

STYLE = ('Children\'s coloring page, simple black-and-white line art, thick clean black outlines, '
         'no shading, no gray, no color, no text, no letters, no watermark, pure white background, '
         'large simple shapes that are easy to color for ages 5–8, cute and friendly, centered composition, '
         'square 1:1')

# 抽象字（顏色、數字、動詞、問候語）不適合當著色主題，排在後面
ABSTRACT = re.compile(r'^(red|blue|green|yellow|pink|purple|orange|black|white|brown|one|two|three|four|five|six|seven|'
                      r'eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|'
                      r'hi|hello|bye|goodbye|thank you|thanks|please|sorry|yes|no|ok|okay|good|bad|big|small|hot|cold|happy|sad|'
                      r'i|you|he|she|it|we|they|am|is|are|a|an|the|my|your|his|her|this|that|what|who|where|how|can|do|does|have|has|'
                      r'like|love|want|need|go|come|see|look|say|make|play|run|jump|sit|stand|walk|eat|drink|sleep|read|write|sing|dance|'
                      r'morning|afternoon|evening|night|today|tomorrow|yesterday|now|here|there|and|or|but|not|very|too|so|many|much|'
                      r'some|any|all|every|new|old|young|tall|short|long|fast|slow|nice|fine|great)$', re.I)


def slug(en):
    return re.sub(r'[^a-z]', '', en.lower())


def pick_words(m):
    words = m['words']
    scored = []
    for i, w in enumerate(words):
        score = 0
        if (WORDS_IMG / f"{slug(w['en'])}.png").exists():
            score += 2
        if not ABSTRACT.match(w['en'].strip()):
            score += 3
        if ' ' not in w['en'].strip():
            score += 1
        scored.append((-score, i, w))
    scored.sort()
    return [w for _, _, w in scored[:2]]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--levels', default='1-4')
    args = ap.parse_args()
    lo, hi = (int(x) for x in args.levels.split('-'))
    data = json.loads((CACHE / 'missions.json').read_text())
    courses = {c['level']: c for c in data['courses']}
    items = []
    for m in data['missions']:
        if not lo <= m['level'] <= hi:
            continue
        ws = pick_words(m)
        subject = ws[0]['en'] if len(ws) == 1 else f"{ws[0]['en']} and {ws[1]['en']}"
        scene = f" Scene: {m['theme']} ({m['titleEn']})."
        prompt = f"Coloring page of: {subject}.{scene} {STYLE}"
        items.append({'id': f"l{m['level']}-m{m['id']}", 'level': m['level'], 'mission': m['id'],
                      'title': m['title'], 'titleEn': m['titleEn'], 'island': courses[m['level']]['island'],
                      'words': [{'en': w['en'], 'zh': w['zh']} for w in ws], 'prompt': prompt,
                      'out': f"public/coloring/l{m['level']}-m{m['id']}.png"})
    CACHE.mkdir(exist_ok=True)
    (CACHE / 'coloring-prompts.json').write_text(json.dumps(items, ensure_ascii=False, indent=1))
    lines = [f'# 著色圖提示詞清單（L{lo}–L{hi}，共 {len(items)} 張；scripts/gen_coloring_prompts.py 產生）', '',
             '每課一張線稿 → `public/coloring/l{n}-m{id}.png`。主題字是程式挑的「最具體、有去背圖」的 1–2 個單字，可以手動改。', '',
             '| 檔名 | 島・課 | 主題字 | 提示詞 |', '|---|---|---|---|']
    for it in items:
        ws = '、'.join(f"{w['en']} {w['zh']}" for w in it['words'])
        lines.append(f"| {it['id']}.png | {it['island']} 第 {it['mission']} 課 {it['title']} | {ws} | {it['prompt']} |")
    OUT_MD.write_text('\n'.join(lines) + '\n')
    print(f'{len(items)} 張 → {OUT_MD.relative_to(ROOT)}、.cache/coloring-prompts.json')


if __name__ == '__main__':
    main()
