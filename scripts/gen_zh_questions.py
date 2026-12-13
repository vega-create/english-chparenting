#!/usr/bin/env python3
"""L1–L4 闖關題目的中文唸法：用 ElevenLabs 預錄，取代瀏覽器機器語音。

Vega 2026-12-13：手機內建中文語音尖、像機器人。試聽後：multilingual_v2 的中文都怪怪的，
v3 好很多 → 用 eleven_v3 + Anna Su（聲音最好聽）。

用法：
  python3 scripts/gen_zh_questions.py list   <輸出目錄>   # 只列出要錄的句子（review.md），不花額度
  python3 scripts/gen_zh_questions.py gen    <輸出目錄>   # 錄還沒錄過的
上傳（一定要 --remote）：見 scripts/upload_zh_questions.sh

檔名 = 題目原文 UTF-8 的 FNV-1a 32 位元 hex，跟 src/lib/audio.ts 的 zhSlug() 必須一致。
R2 路徑：adventure-audio/lessons/zh/<hash>.mp3
"""
import re, json, os, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'src/data/missions.ts')
VOICE = '9lHjugDhwqoxA5MhX0az'   # Anna Su（跟旁白同一個聲音）
MODEL = 'eleven_v3'               # v3 中文聲調比 multilingual_v2 準很多
LEVELS = range(1, 5)              # 只有 L1–L4 會自動唸題目（Challenge.tsx AUTO_READ_ZH_MAX_LEVEL）
DQ = r'"((?:[^"\\]|\\.)*)"'; SQ = r"'((?:[^'\\]|\\.)*)'"
EXTRA = ['拼拼看']                 # 拼字題只念這句，接著播單字錄音


def unesc(t): return t.replace("\\'", "'").replace('\\"', '"')


def fnv1a(text: str) -> str:
    h = 0x811c9dc5
    for b in text.encode('utf-8'):
        h ^= b
        h = (h * 0x01000193) & 0xffffffff
    return f'{h:08x}'


def spoken(t: str):
    """題目顯示文字 → 要唸的文字。回 None 表示不錄（例如有音標，交給原本的 TTS）。"""
    if re.search(r'/[^/ ]+/', t): return None
    t = re.sub(r'[\U0001F000-\U0001FAFF☀-➿️]', '', t)  # emoji
    t = t.replace('___', '…')                                       # 填空處停頓
    t = re.sub(r'（([^）]*)）', r'，\1', t)                           # （提示）→ ，提示
    t = re.sub(r'\s+', ' ', t).strip(' ，')
    return t or None


def questions():
    s = open(SRC).read()
    out = {}
    for L in LEVELS:
        for mm in re.finditer(r"const L%d_M(\d+): Mission = \{(.*?)\n\};" % L, s, re.S):
            cm = re.search(r"challenges:\s*\[(.*?)\n\s*\],", mm.group(2), re.S)
            if not cm: continue
            for m in re.finditer(r"type:\s*'([\w-]+)'[^\n]*?question:\s*(?:" + DQ + '|' + SQ + ')', cm.group(1)):
                if m.group(1) == 'spell': continue
                q = unesc(m.group(2) if m.group(2) is not None else m.group(3))
                out[q] = spoken(q)
    for q in EXTRA: out[q] = q
    items = [{'question': q, 'text': t, 'file': fnv1a(q) + '.mp3'} for q, t in out.items() if t]
    files = [i['file'] for i in items]
    assert len(files) == len(set(files)), 'hash 撞名，要換演算法'
    return items


def tts(text, path, key):
    body = json.dumps({'text': text, 'model_id': MODEL, 'language_code': 'zh',
                       'voice_settings': {'stability': 0.5, 'similarity_boost': 0.85}}).encode()
    req = urllib.request.Request(
        f'https://api.elevenlabs.io/v1/text-to-speech/{VOICE}?output_format=mp3_44100_128',
        data=body, headers={'xi-api-key': key, 'Content-Type': 'application/json'})
    data = urllib.request.urlopen(req, timeout=60).read()
    open(path, 'wb').write(data)


def main():
    mode, outdir = sys.argv[1], sys.argv[2]
    os.makedirs(outdir, exist_ok=True)
    items = questions()
    with open(os.path.join(outdir, 'review.md'), 'w') as f:
        f.write(f'# L1–L4 題目中文錄音（Anna Su / eleven_v3）共 {len(items)} 句\n\n| 檔名 | 題目 | 實際唸 |\n|---|---|---|\n')
        for i in items: f.write(f"| {i['file']} | {i['question']} | {i['text']} |\n")
    json.dump(items, open(os.path.join(outdir, 'manifest.json'), 'w'), ensure_ascii=False, indent=1)
    print(len(items), 'items')
    if mode != 'gen': return
    key = ''
    for fn in ('.env.local', '.env'):
        p = os.path.join(ROOT, fn)
        if os.path.exists(p):
            for line in open(p):
                if line.startswith('ELEVENLABS_API_KEY='): key = line.split('=', 1)[1].strip().strip('"\'')
    assert key, 'ELEVENLABS_API_KEY not found'
    made = 0
    for i in items:
        p = os.path.join(outdir, i['file'])
        if os.path.exists(p) and os.path.getsize(p) > 1000: continue
        tts(i['text'], p, key); made += 1
        if made % 25 == 0: print('made', made, flush=True)
    print('done, new files:', made)


if __name__ == '__main__':
    main()
