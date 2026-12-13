#!/usr/bin/env python3
"""L1–L2 闖關題目的注音：建置前先產生 src/data/zhuyin.json，網站用 <ruby> 標在國字上。

Vega 2026-12-13：低級數看不懂國字，國字旁邊寫注音。

用法：python3 scripts/gen_zhuyin.py            # 更新 src/data/zhuyin.json 與 scripts/zhuyin-review.md
需要：pip3 install --user pypinyin

自動標注的破音字會錯（長、得、好…），常見的放在 OVERRIDES；其他請 Vega 看 zhuyin-review.md 核對，
有錯就加進 OVERRIDES 再跑一次（整個詞一起寫，比對時先長後短）。
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_zh_questions as g
from pypinyin import pinyin, Style

ROOT = g.ROOT
OUT = os.path.join(ROOT, 'src/data/zhuyin.json')
REVIEW = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'zhuyin-review.md')
LEVELS = range(1, 3)   # 只有 L1–L2 顯示注音

# 詞 → 注音（每字一個，空白分隔）。台灣讀法。
OVERRIDES = {
    '長長': 'ㄔㄤˊ ㄔㄤˊ', '長的': 'ㄔㄤˊ ㄉㄜ˙', '很長': 'ㄏㄣˇ ㄔㄤˊ',
    '什麼': 'ㄕㄜˊ ㄇㄜ˙', '和': 'ㄏㄢˋ', '誰': 'ㄕㄟˊ',
    '一個': 'ㄧˊ ㄍㄜ˙', '一隻': 'ㄧˋ ㄓ', '一顆': 'ㄧˋ ㄎㄜ', '一起': 'ㄧˋ ㄑㄧˇ', '一下': 'ㄧˊ ㄒㄧㄚˋ',
    '不是': 'ㄅㄨˊ ㄕˋ', '不對': 'ㄅㄨˊ ㄉㄨㄟˋ', '不要': 'ㄅㄨˊ ㄧㄠˋ',
    '得到': 'ㄉㄜˊ ㄉㄠˋ', '覺得': 'ㄐㄩㄝˊ ㄉㄜ˙', '記得': 'ㄐㄧˋ ㄉㄜ˙',
    '好的': 'ㄏㄠˇ ㄉㄜ˙', '你好': 'ㄋㄧˇ ㄏㄠˇ', '喜好': 'ㄒㄧˇ ㄏㄠˋ',
    '著': 'ㄓㄜ˙', '跟著': 'ㄍㄣ ㄓㄜ˙', '著色': 'ㄓㄨㄛˊ ㄙㄜˋ',
    '了': 'ㄌㄜ˙', '的': 'ㄉㄜ˙', '嗎': 'ㄇㄚ˙', '呢': 'ㄋㄜ˙', '吧': 'ㄅㄚ˙', '啊': 'ㄚ˙',
    '數數看': 'ㄕㄨˇ ㄕㄨˋ ㄎㄢˋ', '數字': 'ㄕㄨˋ ㄗˋ', '幾個': 'ㄐㄧˇ ㄍㄜ˙',
    '音': 'ㄧㄣ', '母音': 'ㄇㄨˇ ㄧㄣ', '子音': 'ㄗˇ ㄧㄣ', '發音': 'ㄈㄚ ㄧㄣ',
    '法': 'ㄈㄚˇ', '血': 'ㄒㄧㄝˇ', '牛奶': 'ㄋㄧㄡˊ ㄋㄞˇ',
    '複習': 'ㄈㄨˋ ㄒㄧˊ', '大聲': 'ㄉㄚˋ ㄕㄥ', '上次': 'ㄕㄤˋ ㄘˋ',
}
_OV = sorted(OVERRIDES.items(), key=lambda kv: -len(kv[0]))


def annotate(text):
    """→ [[字, 注音或 null], ...]；非國字（英文、標點、空白）注音為 null。"""
    out = []
    i = 0
    while i < len(text):
        hit = None
        for w, z in _OV:
            if text.startswith(w, i):
                hit = (w, z.split()); break
        if hit:
            for c, z in zip(hit[0], hit[1]): out.append([c, z])
            i += len(hit[0]); continue
        c = text[i]
        if re.match(r'[一-鿿]', c):
            out.append([c, pinyin(c, style=Style.BOPOMOFO)[0][0]])
        else:
            out.append([c, None])
        i += 1
    return out


def main():
    g.LEVELS = LEVELS
    items = g.questions()
    data = {it['question']: annotate(it['question']) for it in items}
    json.dump(data, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
    with open(REVIEW, 'w') as f:
        f.write(f'# L1–L2 題目注音核對（共 {len(data)} 句）\n\n有錯的字：把整個詞加進 scripts/gen_zhuyin.py 的 OVERRIDES，再跑一次。\n\n')
        for q, segs in data.items():
            f.write(f'- {q}\n  - ' + ' '.join(f'{c}({z})' for c, z in segs if z) + '\n')
    print(len(data), 'questions →', OUT)


if __name__ == '__main__':
    main()
