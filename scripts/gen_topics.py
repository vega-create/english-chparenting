#!/usr/bin/env python3
"""
冒險英語「主題素材」PDF 產生器：動詞三態表、節慶教案包。

讀 .cache/topics.json（由 scripts/dump-topics.ts 產生），沿用 gen_downloads.py 的字型、標頭色帶、QR、
頁尾授權與表格樣式，產到 public/downloads/topics/，清單寫到 src/data/topic-downloads.json。

    python3 scripts/gen_topics.py                      # 全部
    python3 scripts/gen_topics.py --only verb-forms    # 只產動詞三態
    python3 scripts/gen_topics.py --only christmas     # 只產一個節慶
    python3 scripts/gen_topics.py --no-manifest

版型（kind）：
    verb-forms   chart（總表 2 頁＋KK 例句附錄）、practice（三態填空／看中文寫三態／句子改過去式＋解答）、quiz（20 題＋解答）
    holiday-*    lesson-plan（2 頁）、reader（故事讀本 2 頁）、worksheet（1 頁）、quiz（1 頁＋解答）、flashcards（閃卡大圖版）

所有打亂都用固定種子，重跑結果一樣（瀏覽器快取才不會每次部署失效）。
"""
import argparse
import json
import random
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from gen_downloads import (  # noqa: E402
    BRAND, CACHE, LICENSE, OUT_DIR, ROOT, SITE, PREVIEW_DIR, S, P, box_table, clean, esc, four_lines, kk, qr_drawing,
    setup_fonts, word_image, _pf,
)
from reportlab.lib import colors  # noqa: E402
from reportlab.lib.enums import TA_CENTER  # noqa: E402
from reportlab.lib.pagesizes import A4, landscape  # noqa: E402
from reportlab.lib.units import mm  # noqa: E402
from reportlab.pdfbase import pdfmetrics  # noqa: E402
from reportlab.pdfgen.canvas import Canvas  # noqa: E402
from reportlab.graphics import renderPDF  # noqa: E402
from reportlab.platypus import (BaseDocTemplate, Frame, PageBreak, PageTemplate, Paragraph, Spacer, Table,  # noqa: E402
                                TableStyle, KeepTogether)

TOPIC_DIR = OUT_DIR / 'topics'
MANIFEST = ROOT / 'src' / 'data' / 'topic-downloads.json'
VERB_COLOR = '#3AA86A'          # 與 L9 時間島同色
VERB_URL = f'{SITE}/verbs'      # QR 回動詞三態查詢頁（可聽發音）
GRAY = '#555555'


# ─────────────────────────── 共用文件版型 ───────────────────────────
class TopicDoc(BaseDocTemplate):
    """每頁畫：主題色標頭（小字路徑、大標題、英文標題、副標）、右上 QR、頁尾授權。"""

    def __init__(self, path, color, kicker, title, title_en, subtitle, url, pagesize=A4, header_h=26 * mm, **kw):
        self.color = colors.HexColor(color)
        self.kicker, self.title_zh, self.title_en, self.subtitle, self.url = kicker, title, title_en, subtitle, url
        self.header_h = header_h
        super().__init__(str(path), pagesize=pagesize, leftMargin=14 * mm, rightMargin=14 * mm,
                         topMargin=header_h + 8 * mm, bottomMargin=16 * mm,
                         title=f'{title} {subtitle}｜{BRAND}', author=BRAND, subject=LICENSE, invariant=1, **kw)  # invariant：不寫時間戳與隨機 ID，重跑結果一樣
        W, H = pagesize
        frame = Frame(self.leftMargin, self.bottomMargin, W - self.leftMargin - self.rightMargin,
                      H - self.topMargin - self.bottomMargin, id='body', leftPadding=0, rightPadding=0,
                      topPadding=0, bottomPadding=0)
        self.addPageTemplates([PageTemplate(id='p', frames=[frame], onPage=self._decorate)])

    def _decorate(self, c, doc):
        W, H = doc.pagesize
        c.saveState()
        c.setFillColor(self.color)
        c.rect(0, H - self.header_h, W, self.header_h, stroke=0, fill=1)
        c.setFillColor(colors.white)
        c.setFont('TC', 10)
        c.drawString(doc.leftMargin, H - 9 * mm, f'{self.kicker}　｜　{self.subtitle}')
        c.setFont('TC-Bold', 16)
        t = clean(self.title_zh)
        c.drawString(doc.leftMargin, H - 18 * mm, t)
        c.setFont('TC', 11)
        c.drawString(doc.leftMargin + pdfmetrics.stringWidth(t, 'TC-Bold', 16) + 4 * mm, H - 18 * mm, clean(self.title_en))
        qs = self.header_h - 4 * mm
        qx = W - doc.rightMargin - qs
        c.setFillColor(colors.white)
        c.roundRect(qx - 1.5 * mm, H - self.header_h + 0.5 * mm, qs + 3 * mm, qs + 3 * mm, 2, stroke=0, fill=1)
        renderPDF.draw(qr_drawing(self.url, qs), c, qx, H - self.header_h + 2 * mm)
        c.setFillColor(colors.white)
        c.setFont('TC', 6.5)
        c.drawRightString(qx - 3 * mm, H - self.header_h + 3 * mm, '掃描到網站聽發音、看更多 →')
        c.setStrokeColor(colors.HexColor('#DDDDDD'))
        c.setLineWidth(0.5)
        c.line(doc.leftMargin, 11 * mm, W - doc.rightMargin, 11 * mm)
        c.setFillColor(colors.HexColor('#666666'))
        c.setFont('TC', 7.5)
        c.drawString(doc.leftMargin, 6.5 * mm, f'english.chparenting.com ｜ {BRAND} ｜ {LICENSE}')
        c.drawRightString(W - doc.rightMargin, 6.5 * mm, f'第 {doc.page} 頁')
        c.restoreState()


def sec(text, color):
    return P(text, S('sec', 11.5, bold=True, color=color, space_before=4, space_after=3))


def grid(data, widths, color, header=True, font_size=9, zebra=True, align_center_cols=()):
    """box_table 的主題色版本（box_table 吃 level 查島色，這裡直接給色碼）。"""
    t = Table(data, colWidths=widths, repeatRows=1 if header else 0)
    style = [
        ('FONTNAME', (0, 0), (-1, -1), 'TC'), ('FONTSIZE', (0, 0), (-1, -1), font_size),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'), ('LEADING', (0, 0), (-1, -1), font_size * 1.35),
        ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#CFCFCF')),
        ('TOPPADDING', (0, 0), (-1, -1), 1.6), ('BOTTOMPADDING', (0, 0), (-1, -1), 2.2),
        ('LEFTPADDING', (0, 0), (-1, -1), 4), ('RIGHTPADDING', (0, 0), (-1, -1), 4),
    ]
    if header:
        style += [('BACKGROUND', (0, 0), (-1, 0), colors.HexColor(color)), ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                  ('FONTNAME', (0, 0), (-1, 0), 'TC-Bold')]
    if zebra:
        for r in range(1 if header else 0, len(data)):
            if (r - (1 if header else 0)) % 2 == 1:
                style.append(('BACKGROUND', (0, r), (-1, r), colors.HexColor('#F7F7F7')))
    for ci in align_center_cols:
        style.append(('ALIGN', (ci, 0), (ci, -1), 'CENTER'))
    t.setStyle(TableStyle(style))
    return t


def answer_lines(n, width, color='#9FB3D9'):
    """n 條書寫底線（學生作答用）。"""
    rows = [[''] for _ in range(n)]
    t = Table(rows, colWidths=[width], rowHeights=[9 * mm] * n)
    t.setStyle(TableStyle([('LINEBELOW', (0, 0), (-1, -1), 0.6, colors.HexColor(color)),
                           ('LEFTPADDING', (0, 0), (-1, -1), 0)]))
    return t


def fill_cells(n_rows, n_cols, widths, row_h=8 * mm):
    """空白格（填寫三態用）。"""
    t = Table([[''] * n_cols for _ in range(n_rows)], colWidths=widths, rowHeights=[row_h] * n_rows)
    t.setStyle(TableStyle([('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#CFCFCF'))]))
    return t


# ═══════════════════════════ A. 動詞三態 ═══════════════════════════
def verb_kk(v, i):
    return kk(v['kk'][i], '#444444')


def build_verb_chart(data, path):
    """第 1 頁規則動詞、第 2 頁不規則動詞（兩欄、依分類、可貼教室）；第 3 頁起附錄：KK 與例句。"""
    verbs = data['verbs']['list']
    C = VERB_COLOR
    story = []
    cell = S('vc', 9.4, leading=11.5)
    cellb = S('vcb', 9.4, leading=11.5, bold=True)
    hdr = S('vh', 9, bold=True, color='#FFFFFF')
    grp_style = S('vg', 8.6, bold=True, color=C)

    def two_col_table(groups, info_map, hint_key):
        # groups: list of (group_key, [verbs])  → 攤平成列，再切成左右兩欄
        rows = []
        for g, vs in groups:
            inf = info_map[g]
            rows.append(('G', f"{esc(inf['title'])}　<font color='{GRAY}' size=7.5>{esc(inf['example'])}</font>"))
            for v in vs:
                rows.append(('V', v))
        half = (len(rows) + 1) // 2
        left, right = rows[:half], rows[half:]
        right += [None] * (len(left) - len(right))
        head = [P('原形', hdr), P('過去式', hdr), P('過去分詞', hdr), P('中文', hdr)]
        data_rows = [head + head]
        spans = []
        for ri, (l, r) in enumerate(zip(left, right), start=1):
            row = []
            for ci, item in enumerate((l, r)):
                base = ci * 4
                if item is None:
                    row += ['', '', '', '']
                elif item[0] == 'G':
                    row += [P(item[1], grp_style), '', '', '']
                    spans.append(('SPAN', (base, ri), (base + 3, ri)))
                else:
                    v = item[1]
                    row += [P(f"<b>{esc(v['base'])}</b>", cellb), P(esc(v['past']), cell), P(esc(v['pp']), cell), P(esc(v['zh']), cell)]
            data_rows.append(row)
        w = [21 * mm, 22 * mm, 23 * mm, 25 * mm]
        t = Table(data_rows, colWidths=w + w, repeatRows=1)
        style = [
            ('FONTNAME', (0, 0), (-1, -1), 'TC'), ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#CFCFCF')),
            ('BOX', (0, 0), (3, -1), 0.8, colors.HexColor(C)), ('BOX', (4, 0), (7, -1), 0.8, colors.HexColor(C)),
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor(C)),
            ('TOPPADDING', (0, 0), (-1, -1), 1.6 if len(left) > 30 else 3.2), ('BOTTOMPADDING', (0, 0), (-1, -1), 2.0 if len(left) > 30 else 3.8),
            ('LEFTPADDING', (0, 0), (-1, -1), 3.5), ('RIGHTPADDING', (0, 0), (-1, -1), 3),
        ] + spans
        for ri, (l, r) in enumerate(zip(left, right), start=1):
            if l and l[0] == 'G':
                style.append(('BACKGROUND', (0, ri), (3, ri), colors.HexColor('#EAF6EE')))
            if r and r[0] == 'G':
                style.append(('BACKGROUND', (4, ri), (7, ri), colors.HexColor('#EAF6EE')))
        t.setStyle(TableStyle(style))
        return t

    # 第 1 頁：規則
    reg_groups = [(g, [v for v in verbs if v['regular'] and v['group'] == g]) for g in ('ed', 'd', 'double', 'ied')]
    n_reg = sum(len(vs) for _, vs in reg_groups)
    story.append(P(f"<b>規則動詞 {n_reg} 個</b>　過去式與過去分詞相同，都加 -ed；只有四種拼法變化。"
                   f"<font color='{GRAY}'>　發音：字尾 /t/ /d/ 之後唸 /ɪd/（wanted），無聲子音後唸 /t/（helped），其餘唸 /d/（played）。</font>",
                   S('intro', 9, leading=13, space_after=4)))
    story.append(two_col_table(reg_groups, data['verbs']['regularGroups'], 'rule'))
    story.append(PageBreak())
    # 第 2 頁：不規則
    irr_groups = [(g, [v for v in verbs if not v['regular'] and v['group'] == g]) for g in ('aaa', 'abb', 'aba', 'abc')]
    n_irr = sum(len(vs) for _, vs in irr_groups)
    story.append(P(f"<b>不規則動詞 {n_irr} 個</b>　沒有 -ed，要分組記：A–A–A 三態同形、A–B–B 過去式＝過去分詞、A–B–A 原形＝過去分詞、A–B–C 三態都不同。"
                   f"<font color='{GRAY}'>　背法：一組一組唸出聲（go–went–gone），不要一個字一個字背。</font>",
                   S('intro', 9, leading=13, space_after=4)))
    story.append(two_col_table(irr_groups, data['verbs']['irregularGroups'], 'hint'))
    # 附錄：KK 與例句
    story.append(PageBreak())
    story.append(sec('附錄：KK 音標與例句（現在式／過去式對照）', C))
    story.append(P('每個字一句現在式、一句過去式，同一個情境，學生對照就看得出哪個字變了。', S('note', 8.5, color=GRAY, space_after=3)))
    ex = S('ex', 8, leading=10.5)
    rows = [[P(h, hdr) for h in ('動詞三態', 'KK 音標', '例句（現在式 → 過去式）')]]
    for v in verbs:
        rows.append([
            P(f"<b>{esc(v['base'])}</b> – {esc(v['past'])} – {esc(v['pp'])}<br/><font color='{GRAY}'>{esc(v['zh'])}</font>", ex),
            P('<br/>'.join(verb_kk(v, i) for i in range(3)), ex),
            P(f"{esc(v['ex']['present'])}　<font color='#888888'>{esc(v['ex']['presentZh'])}</font><br/>"
              f"{esc(v['ex']['past'])}　<font color='#888888'>{esc(v['ex']['pastZh'])}</font>", ex),
        ])
    story.append(grid(rows, [46 * mm, 40 * mm, None], C, font_size=8))

    doc = TopicDoc(path, C, '主題素材・動詞三態', '國小常用動詞三態總表', 'Verb Forms Chart', f'{len(verbs)} 個動詞・規則／不規則分頁・可貼教室', VERB_URL)
    doc.build(story)
    return doc.page


def build_verb_practice(data, path):
    """學生練習版：① 三態填空 ② 看中文寫三態 ③ 句子改過去式，各一頁；第 4 頁解答。固定種子。"""
    verbs = data['verbs']['list']
    C = VERB_COLOR
    rng = random.Random(9001)
    story = []
    hdr = S('vh', 9, bold=True, color='#FFFFFF')
    cell = S('c', 9.5, leading=12)
    note = S('note', 8.5, color=GRAY, space_after=3)

    # ① 三態填空：30 個字，給其中一態，寫另外兩態
    pick1 = rng.sample([v for v in verbs if not v['regular']], 18) + rng.sample([v for v in verbs if v['regular']], 12)
    rng.shuffle(pick1)
    given = [rng.randrange(3) for _ in pick1]
    story.append(sec('① 三態填空：每行給一個，把另外兩個寫出來', C))
    story.append(P('姓名：______________　班級：________　日期：____________', note))
    rows = [[P(h, hdr) for h in ('#', '原形', '過去式', '過去分詞', '中文')]]
    for i, (v, g) in enumerate(zip(pick1, given), 1):
        forms = [v['base'], v['past'], v['pp']]
        rows.append([P(str(i), cell)] + [P(f"<b>{esc(f)}</b>" if j == g else '', cell) for j, f in enumerate(forms)] + [P(esc(v['zh']), cell)])
    t = grid(rows, [9 * mm, 42 * mm, 42 * mm, 42 * mm, None], C, font_size=9.5, zebra=False, align_center_cols=(0,))
    t.setStyle(TableStyle([('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#F7F7F7')]),
                           ('TOPPADDING', (0, 1), (-1, -1), 2.4), ('BOTTOMPADDING', (0, 1), (-1, -1), 3.2)]))
    story.append(t)
    story.append(PageBreak())

    # ② 看中文寫三態：20 個字
    pick2 = rng.sample([v for v in verbs if v not in pick1], 20)
    story.append(sec('② 看中文寫三態：原形、過去式、過去分詞都要寫', C))
    story.append(P('姓名：______________　班級：________　日期：____________', note))
    rows = [[P(h, hdr) for h in ('#', '中文', '原形', '過去式', '過去分詞')]]
    for i, v in enumerate(pick2, 1):
        rows.append([P(str(i), cell), P(f"<b>{esc(v['zh'])}</b>", cell), '', '', ''])
    t = grid(rows, [9 * mm, 36 * mm, 44 * mm, 44 * mm, None], C, font_size=9.5, zebra=False, align_center_cols=(0,))
    t.setStyle(TableStyle([('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#F7F7F7')]),
                           ('TOPPADDING', (0, 1), (-1, -1), 3.6), ('BOTTOMPADDING', (0, 1), (-1, -1), 4.6)]))
    story.append(t)
    story.append(Spacer(1, 4 * mm))
    story.append(P(f"<b>提示</b>　規則動詞：{esc(data['verbs']['regularGroups']['ed']['example'])}、{esc(data['verbs']['regularGroups']['ied']['example'])}；"
                   f"不規則動詞一組一組唸：go–went–gone。寫完翻到解答頁自己對。", S('hint', 8.5, color=GRAY)))
    story.append(PageBreak())

    # ③ 句子改過去式：12 句
    pick3 = rng.sample([v for v in verbs if v not in pick1[:10]], 12)
    story.append(sec('③ 句子改過去式：把句子改成過去式，寫在底線上', C))
    story.append(P('姓名：______________　班級：________　日期：____________　範例：I play basketball every day. → I played basketball yesterday.', note))
    for i, v in enumerate(pick3, 1):
        story.append(KeepTogether([
            P(f"{i}. {esc(v['ex']['present'])}　<font color='#888888'>{esc(v['ex']['presentZh'])}</font>", S('q', 10, leading=14, space_before=2)),
            answer_lines(1, 182 * mm),
        ]))
    story.append(PageBreak())

    # 解答
    story.append(sec('解答', C))
    story.append(P('① 三態填空', S('h3', 9.5, bold=True, space_before=2)))
    rows = [[P(h, hdr) for h in ('#', '原形', '過去式', '過去分詞')]] * 1
    ans1 = [[P(str(i), cell), P(esc(v['base']), cell), P(esc(v['past']), cell), P(esc(v['pp']), cell)] for i, v in enumerate(pick1, 1)]
    half = 15
    left = [rows[0]] + ans1[:half]
    right = [rows[0]] + ans1[half:]
    merged = [l + r for l, r in zip(left, right)]
    story.append(grid(merged, [8 * mm, 25 * mm, 28 * mm, 30 * mm] * 2, C, font_size=8.5, align_center_cols=(0, 4)))
    story.append(P('② 看中文寫三態', S('h3', 9.5, bold=True, space_before=5)))
    ans2 = [[P(str(i), cell), P(esc(v['zh']), cell), P(f"{esc(v['base'])} – {esc(v['past'])} – {esc(v['pp'])}", cell)] for i, v in enumerate(pick2, 1)]
    merged = [[P(h, hdr) for h in ('#', '中文', '三態')] * 2] + [l + r for l, r in zip(ans2[:10], ans2[10:])]
    story.append(grid(merged, [8 * mm, 24 * mm, 59 * mm] * 2, C, font_size=8.5, align_center_cols=(0, 3)))
    story.append(P('③ 句子改過去式', S('h3', 9.5, bold=True, space_before=5)))
    story.append(P('<br/>'.join(f"{i}. {esc(v['ex']['past'])}　<font color='#888888'>{esc(v['ex']['pastZh'])}</font>" for i, v in enumerate(pick3, 1)),
                   S('a3', 9, leading=13)))

    doc = TopicDoc(path, C, '主題素材・動詞三態', '動詞三態學生練習版', 'Verb Forms Practice', '三態填空・看中文寫三態・句子改過去式・附解答', VERB_URL)
    doc.build(story)
    return doc.page


def mc_options(v, verbs, rng):
    """選擇題選項：正確過去式＋三個干擾（原形、過去分詞、錯誤 -ed 或別字過去式），去重補足到 4 個。"""
    correct = v['past']
    pool = [v['base'], v['pp']]
    if not v['regular']:
        pool.append(v['base'] + ('d' if v['base'].endswith('e') else 'ed'))
    else:
        pool.append(v['base'] + 'ing')
    others = [x['past'] for x in verbs if x is not v]
    opts = []
    for o in pool:
        if o != correct and o not in opts:
            opts.append(o)
    while len(opts) < 3:
        o = rng.choice(others)
        if o != correct and o not in opts:
            opts.append(o)
    opts = opts[:3] + [correct]
    rng.shuffle(opts)
    return opts


def build_verb_quiz(data, path):
    """小考卷：A 選擇 10 題（句子選過去式）、B 填寫 10 題（原形→過去式→過去分詞）；第 2 頁解答。"""
    verbs = data['verbs']['list']
    C = VERB_COLOR
    rng = random.Random(9002)
    story = []
    cell = S('c', 9.5, leading=12)
    hdr = S('vh', 9, bold=True, color='#FFFFFF')

    pickA = rng.sample([v for v in verbs if not v['regular']], 7) + rng.sample([v for v in verbs if v['regular']], 3)
    rng.shuffle(pickA)
    story.append(P('姓名：______________　班級：________　座號：____　得分：________', S('note', 9, color=GRAY, space_after=3)))
    story.append(sec('A. 選擇：選出正確的過去式填入句子（每題 5 分）', C))
    qa = []
    for i, v in enumerate(pickA, 1):
        sent = v['ex']['past']
        # 把句中的過去式換成空格（只換第一個、整字比對）
        blank = re.sub(r'\b' + re.escape(v['past'].split(' / ')[0]) + r'\b', '______', sent, count=1)
        opts = mc_options(v, verbs, rng)
        qa.append((v, opts))
        labels = '　'.join(f"({'ABCD'[j]}) {esc(o)}" for j, o in enumerate(opts))
        story.append(P(f"（　）{i}. {esc(blank)}　<font color='#888888'>{esc(v['ex']['pastZh'])}</font><br/>　　　　{labels}", S('q', 9.8, leading=14.5, space_before=1.5, space_after=1.5)))
    story.append(Spacer(1, 3 * mm))

    pickB = rng.sample([v for v in verbs if v not in pickA], 10)
    story.append(sec('B. 填寫：寫出過去式與過去分詞（每題 5 分，兩格都對才給分）', C))
    rows = [[P(h, hdr) for h in ('#', '原形', '中文', '過去式', '過去分詞')]]
    for i, v in enumerate(pickB, 1):
        rows.append([P(str(i), cell), P(f"<b>{esc(v['base'])}</b>", cell), P(esc(v['zh']), cell), '', ''])
    t = grid(rows, [9 * mm, 34 * mm, 34 * mm, 52 * mm, None], C, font_size=9.5, zebra=False, align_center_cols=(0,))
    t.setStyle(TableStyle([('TOPPADDING', (0, 1), (-1, -1), 2.6), ('BOTTOMPADDING', (0, 1), (-1, -1), 3.4)]))
    story.append(t)

    story.append(PageBreak())
    story.append(sec('解答', C))
    story.append(P('<b>A. 選擇</b>　' + '　'.join(f"{i}. ({'ABCD'[opts.index(v['past'])]}) {esc(v['past'])}" for i, (v, opts) in enumerate(qa, 1)), S('a', 9.5, leading=15)))
    story.append(Spacer(1, 3 * mm))
    story.append(P('<b>B. 填寫</b>', S('a', 9.5)))
    rows = [[P(h, hdr) for h in ('#', '原形', '過去式', '過去分詞')]] + [[P(str(i), cell), P(esc(v['base']), cell), P(esc(v['past']), cell), P(esc(v['pp']), cell)] for i, v in enumerate(pickB, 1)]
    story.append(grid(rows, [9 * mm, 40 * mm, 50 * mm, None], C, font_size=9.5, align_center_cols=(0,)))

    doc = TopicDoc(path, C, '主題素材・動詞三態', '動詞三態小考卷', 'Verb Forms Quiz', '20 題・選擇 10＋填寫 10・滿分 100・附解答', VERB_URL)
    doc.build(story)
    return doc.page


# ═══════════════════════════ B. 節慶教案包 ═══════════════════════════
def holiday_url(h):
    return f"{SITE}/downloads/teachers/holidays/{h['slug']}"


def hdoc(path, h, subtitle, pagesize=A4):
    return TopicDoc(path, h['color'], f"主題素材・節慶教案・{h['grades']}", f"{h['name']}", h['nameEn'], subtitle, holiday_url(h), pagesize=pagesize)


def build_holiday_lesson_plan(data, h, path):
    """2 頁：第 1 頁 50 分鐘五段流程（暖身用故事）＋教學提醒；第 2 頁單字句型總表、故事全文、口說延伸。"""
    C = h['color']
    segs = {s['key']: s for s in data['holidaySegments']}
    total = sum(s['minutes'] for s in data['holidaySegments'])
    body = S('body', 9)
    small = S('small', 8, color=GRAY)
    story = []
    summary = [[P(f"<b>學習目標</b>　{esc(h['intro'])}", body),
                P(f"<b>單字</b> {len(h['words'])} 個　<b>句型</b> {len(h['sentences'])} 句　<b>故事</b> {sum(len(p['en'].split()) for p in h['story']['paragraphs'])} 字　<b>時間</b> {total} 分鐘", body)]]
    st = Table(summary, colWidths=[None, 70 * mm])
    st.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
                            ('LEFTPADDING', (0, 0), (-1, -1), 0), ('LINEBELOW', (0, 0), (-1, 0), 0.6, colors.HexColor(C))]))
    story += [st, Spacer(1, 3 * mm)]

    def steps(seg, extra=None):
        lines = [f"{i}. {esc(s.replace('{goal}', h['goal'].rstrip('。')))}" for i, s in enumerate(seg['steps'], 1)]
        if extra:
            lines += [''] + extra
        return P('<br/>'.join(lines), body)

    def seg_cell(seg):
        return P(f"<b>{esc(seg['title'])}</b><br/><font size=8 color='#666666'>{seg['minutes']} 分鐘</font>", S('sc', 10, align=TA_CENTER))

    p1 = h['story']['paragraphs'][0]
    warm = [f"<b>{esc(p1['speaker'])}:</b> {esc(p1['en'])}", f"<font color='#777777'>{esc(p1['zh'])}</font>"]
    wparts = [f"<b>{esc(w['en'])}</b> {esc(w['zh'])} {kk(w['kk'])}" for w in h['words']]
    words = ['　｜　'.join(wparts[i:i + 2]) for i in range(0, len(wparts), 2)]
    dia = [f"<font color='#666666'>角色：</font>" + '、'.join(dict.fromkeys(p['speaker'] for p in h['story']['paragraphs'])),
           "<font color='#666666'>替換練習：</font>" + '　/　'.join(esc(s['en']) for s in h['sentences'])]
    game = [f"<font color='#666666'>口說延伸：</font>{esc(h['prompts'][0])}"]
    rows = [[P('<b>段落</b>', S('h', 9, align=TA_CENTER, color='#FFFFFF')), P('<b>怎麼帶・用什麼</b>', S('h', 9, color='#FFFFFF'))],
            [seg_cell(segs['warmup']), steps(segs['warmup'], warm)],
            [seg_cell(segs['words']), steps(segs['words'], words)],
            [seg_cell(segs['dialogue']), steps(segs['dialogue'], dia)],
            [seg_cell(segs['game']), steps(segs['game'], game)],
            [seg_cell(segs['wrap']), steps(segs['wrap'])]]
    t = Table(rows, colWidths=[22 * mm, None], repeatRows=1)
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor(C)), ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#CFCFCF')),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'), ('VALIGN', (0, 1), (0, -1), 'MIDDLE'),
        ('BACKGROUND', (0, 1), (0, -1), colors.HexColor('#F4F4F4')),
        ('TOPPADDING', (0, 0), (-1, -1), 4), ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
    ]))
    story += [t, Spacer(1, 3 * mm)]
    story.append(P(f"<b>教學提醒</b>　{esc(h['tip'])}", body))
    story.append(Spacer(1, 1.5 * mm))
    story.append(P(f"<b>配套素材</b>　故事讀本（學生每人一份）、學習單、考卷＋解答、閃卡大圖版，都在 {holiday_url(h)}；"
                   f"家長版讀本在 {SITE}/downloads/parents。", small))

    story.append(PageBreak())
    story.append(sec('單字總表', C))
    hdr = S('vh', 8.5, bold=True, color='#FFFFFF')
    cell = S('cell', 8.5, leading=11)
    rows = [[P(x, hdr) for x in ('單字', 'KK 音標', '中文')]] + [[P(f"<b>{esc(w['en'])}</b>", cell), P(kk(w['kk'], '#222222'), cell), P(esc(w['zh']), cell)] for w in h['words']]
    half = (len(rows) - 1 + 1) // 2
    body_rows = rows[1:]
    merged = [rows[0] * 2] + [l + (body_rows[i + half] if i + half < len(body_rows) else ['', '', '']) for i, l in enumerate(body_rows[:half])]
    story.append(grid(merged, [28 * mm, 30 * mm, 33 * mm] * 2, C, font_size=8.5))
    story.append(Spacer(1, 2.5 * mm))
    story.append(sec('句型總表', C))
    rows = [[P(x, hdr) for x in ('英文', '中文')]] + [[P(esc(s['en']), S('en', 9.5, bold=True)), P(esc(s['zh']), S('zh', 8.5, color='#444444'))] for s in h['sentences']]
    story.append(grid(rows, [None, 60 * mm], C, font_size=8.5))
    story.append(Spacer(1, 2.5 * mm))
    story.append(sec(f"故事全文：{esc(h['story']['title'])}　<font size=9 color='{GRAY}'>{esc(h['story']['titleZh'])}</font>", C))
    for p in h['story']['paragraphs']:
        story.append(P(f"<b>{esc(p['speaker'])}:</b> {esc(p['en'])}<br/><font color='#777777' size=7.5>{esc(p['zh'])}</font>", S('st', 8.5, leading=11.5, space_after=2.5)))
    story.append(sec('口說延伸（口試題）', C))
    story.append(P('<br/>'.join(f"• {esc(p)}" for p in h['prompts']), S('pr', 9, leading=13)))

    doc = hdoc(path, h, f'老師教案・{total} 分鐘課堂流程')
    doc.build(story)
    return doc.page


def build_holiday_reader(data, h, path):
    """學生故事讀本 2 頁：第 1 頁故事（分段標角色、中英對照）；第 2 頁單字表、3 個理解問題、分角色唸說明。"""
    C = h['color']
    story = []
    story.append(P(f"<b>{esc(h['story']['title'])}</b>　<font size=12 color='{GRAY}'>{esc(h['story']['titleZh'])}</font>", S('t', 18, leading=24, align=TA_CENTER, space_after=2)))
    speakers = list(dict.fromkeys(p['speaker'] for p in h['story']['paragraphs']))
    story.append(P('分角色唸：' + '、'.join(f"<b>{esc(s)}</b>" for s in speakers) + '　（旁白 Narrator 由老師唸）', S('r', 8.5, color=GRAY, align=TA_CENTER, space_after=5)))
    en = S('en', 11, leading=16.5)
    zh = S('zh', 8.5, leading=12, color='#777777', space_after=5)
    for i, p in enumerate(h['story']['paragraphs'], 1):
        tag = P(f"<b>{i}</b><br/><font size=7 color='{GRAY}'>{esc(p['speaker'])}</font>", S('tag', 12, align=TA_CENTER, color=C))
        txt = [P(esc(p['en']), en), P(esc(p['zh']), zh)]
        t = Table([[tag, txt]], colWidths=[16 * mm, None])
        t.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 0),
                               ('LINEBEFORE', (1, 0), (1, 0), 1.2, colors.HexColor(C)), ('LEFTPADDING', (1, 0), (1, 0), 6)]))
        story.append(t)
    story.append(PageBreak())
    story.append(sec('故事裡的單字', C))
    hdr = S('vh', 9, bold=True, color='#FFFFFF')
    cell = S('cell', 9.5, leading=12.5)
    rows = [[P(x, hdr) for x in ('單字', 'KK 音標', '中文')]]
    body_rows = [[P(f"<b>{esc(w['en'])}</b>", cell), P(kk(w['kk'], '#222222'), cell), P(esc(w['zh']), cell)] for w in h['words']]
    half = (len(body_rows) + 1) // 2
    merged = [rows[0] * 2] + [l + (body_rows[i + half] if i + half < len(body_rows) else ['', '', '']) for i, l in enumerate(body_rows[:half])]
    story.append(grid(merged, [28 * mm, 30 * mm, 33 * mm] * 2, C, font_size=9.5))
    story.append(Spacer(1, 4 * mm))
    story.append(sec('讀完想一想：用英文回答（答案都在故事裡）', C))
    for i, q in enumerate(h['comprehension'], 1):
        story.append(KeepTogether([P(f"{i}. {esc(q['q'])}　<font color='#888888'>{esc(q['qZh'])}</font>", S('q', 10.5, leading=15, space_before=3)),
                                   answer_lines(2, 182 * mm)]))
    story.append(Spacer(1, 4 * mm))
    story.append(sec('在家也可以這樣用', C))
    story.append(P('① 爸媽唸旁白、孩子唸角色台詞，唸完交換。② 每段只看英文唸一次，看不懂再看中文。③ 掃右上 QR 到網站聽單字發音。'
                   f'<br/>姓名：______________　我唸了 □ 1 次 □ 2 次 □ 3 次　家長簽名：______________', S('home', 9, leading=14)))
    doc = hdoc(path, h, f"故事讀本・{esc(h['story']['title'])}")
    doc.build(story)
    return doc.page


def build_holiday_worksheet(data, h, path):
    """學習單 1 頁：① 單字配對（連連看） ② 句子填空（字庫） ③ 著色框。固定種子。"""
    C = h['color']
    rng = random.Random(sum(ord(c) for c in h['slug']) * 7)
    story = []
    story.append(P('姓名：______________　班級：________　日期：____________', S('note', 9, color=GRAY, space_after=2)))
    words = h['words'][:8]
    left = words[:]
    right = words[:]
    rng.shuffle(right)
    story.append(sec('① 連連看：把英文和中文連起來', C))
    cell = S('m', 11, leading=15)
    rows = [[P(f"<b>{esc(l['en'])}</b>", cell), P('●', S('d', 9, align=TA_CENTER, color='#999999')), '', P('●', S('d', 9, align=TA_CENTER, color='#999999')), P(esc(r['zh']), cell)] for l, r in zip(left, right)]
    t = Table(rows, colWidths=[50 * mm, 8 * mm, 60 * mm, 8 * mm, 50 * mm], rowHeights=[8.6 * mm] * len(rows))
    t.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'MIDDLE'), ('ALIGN', (4, 0), (4, -1), 'LEFT')]))
    story += [t, Spacer(1, 3 * mm)]

    story.append(sec('② 句子填空：從字庫選一個字填進去', C))
    blanks = []
    bank = []
    for s in h['sentences']:
        # 找出句中出現的本課單字（最長的那個），挖空
        hits = [w['en'] for w in h['words'] if re.search(r'\b' + re.escape(w['en']) + r'\b', s['en'], re.I)]
        if not hits:
            # 句子裡沒有本課單字（如 Happy Easter!）：挖最長的實詞，字庫一樣列出
            cands = [x for x in re.findall(r"[A-Za-z']+", s['en']) if len(x) >= 4]
            if not cands:
                continue
            hits = [max(cands, key=len)]
        w = max(hits, key=len)
        m = re.search(r'\b' + re.escape(w) + r'\b', s['en'], re.I)
        blanks.append((s['en'][:m.start()] + '________' + s['en'][m.end():], s['zh'], m.group(0)))
        bank.append(m.group(0))
    rng.shuffle(bank)
    bank = list(dict.fromkeys(bank))
    story.append(P('<b>字庫</b>　' + '　　'.join(esc(b) for b in bank), S('bank', 10, leading=14, space_after=2)))
    for i, (q, zhs, _) in enumerate(blanks, 1):
        story.append(P(f"{i}. {esc(q)}　<font color='#888888'>{esc(zhs)}</font>", S('q', 10.5, leading=16)))
    story.append(Spacer(1, 3 * mm))

    story.append(sec(f"③ 畫畫看：{esc(h['craft']['en'])}　<font size=9 color='{GRAY}'>{esc(h['craft']['zh'])}</font>", C))
    box = Table([['']], colWidths=[182 * mm], rowHeights=[72 * mm])
    box.setStyle(TableStyle([('BOX', (0, 0), (-1, -1), 1, colors.HexColor(C)), ('ROUNDEDCORNERS', [6, 6, 6, 6])]))
    story.append(box)
    story.append(P('畫完寫一句英文：________________________________________________', S('w', 9.5, color=GRAY, space_before=3)))

    doc = hdoc(path, h, '學習單・連連看／填空／畫畫看')
    doc.build(story)
    return doc.page


def build_holiday_quiz(data, h, path):
    """考卷 1 頁＋解答：A 選擇（fill-blank）、B 配對（match：圈出正確的那一組）、C 閱讀（read，依故事讀本作答）。"""
    C = h['color']
    story = []
    story.append(P('姓名：______________　班級：________　座號：____　得分：________　（每題 10 分）', S('note', 9, color=GRAY, space_after=3)))
    q_style = S('q', 10, leading=15, space_before=1.5, space_after=1.5)
    parts = [('fill-blank', 'A. 選擇：選出正確的答案'), ('match', 'B. 配對：圈出英文與中文配對正確的那一組'), ('read', 'C. 閱讀：想一想故事《%s》' % clean(h['story']['title']))]
    n = 0
    keys = []
    for typ, title in parts:
        qs = [q for q in h['quiz'] if q['type'] == typ]
        if not qs:
            continue
        story.append(sec(title, C))
        for q in qs:
            n += 1
            opts = q['options']
            keys.append((n, 'ABCD'[opts.index(q['answer'])], q['answer']))
            labels = '　'.join(f"({'ABCD'[j]}) {esc(o)}" for j, o in enumerate(opts))
            story.append(P(f"（　）{n}. {esc(q['question'])}<br/>　　　　{labels}", q_style))
        story.append(Spacer(1, 2 * mm))
    story.append(PageBreak())
    story.append(sec('解答', C))
    story.append(P('<br/>'.join(f"{i}. ({k})　{esc(a)}" for i, k, a in keys), S('a', 10, leading=16)))
    doc = hdoc(path, h, f'考卷・{len(h["quiz"])} 題・附解答')
    doc.build(story)
    return doc.page


def build_holiday_flashcards(data, h, path):
    """閃卡大圖版：A4 橫式，一字兩頁（正面英文大字＋有圖就放圖；背面中文、KK）。沿用 build_flashcards_large 的版面。"""
    W, H = landscape(A4)
    c = Canvas(str(path), pagesize=landscape(A4), invariant=1)
    c.setTitle(f"{h['name']} 單字閃卡大圖版｜{BRAND}")
    c.setAuthor(BRAND)
    col = colors.HexColor(h['color'])
    url = holiday_url(h)

    def frame(label):
        c.setStrokeColor(col)
        c.setLineWidth(2)
        c.roundRect(10 * mm, 10 * mm, W - 20 * mm, H - 20 * mm, 6 * mm, stroke=1, fill=0)
        c.setFillColor(col)
        c.setFont('TC', 9)
        c.drawString(16 * mm, H - 16 * mm, f"節慶教案・{h['name']} {clean(h['nameEn'])}　{label}")
        c.setFillColor(colors.HexColor('#777777'))
        c.setFont('TC', 7.5)
        c.drawString(16 * mm, 13 * mm, f'english.chparenting.com ｜ {BRAND} ｜ {LICENSE}')
        renderPDF.draw(qr_drawing(url, 14 * mm), c, W - 32 * mm, 12 * mm)

    def fit(text, font, max_size, max_w):
        size = max_size
        while size > 20 and pdfmetrics.stringWidth(text, font, size) > max_w:
            size -= 4
        return size

    for w in h['words']:
        frame('正面')
        img = word_image(w['en'])
        en = clean(w['en'])
        c.setFillColor(colors.HexColor('#222222'))
        if img:
            iw = ih = 95 * mm
            c.drawImage(str(img), (W - iw) / 2, H / 2 - 18 * mm, iw, ih, mask='auto', preserveAspectRatio=True, anchor='c')
            c.setFont('TC-Bold', fit(en, 'TC-Bold', 72, W - 60 * mm))
            c.drawCentredString(W / 2, 32 * mm, en)
        else:
            c.setFont('TC-Bold', fit(en, 'TC-Bold', 120, W - 60 * mm))
            c.drawCentredString(W / 2, H / 2 - 8 * mm, en)
            c.setFont('KK', 30)
            c.setFillColor(colors.HexColor('#666666'))
            c.drawCentredString(W / 2, H / 2 - 32 * mm, clean(w['kk']))
        c.showPage()
        frame('背面')
        c.setFillColor(colors.HexColor('#222222'))
        c.setFont('TC-Bold', fit(clean(w['zh']), 'TC-Bold', 64, W - 60 * mm))
        c.drawCentredString(W / 2, H / 2 + 22 * mm, clean(w['zh']))
        c.setFillColor(colors.HexColor('#555555'))
        c.setFont('TC-Bold', 36)
        c.drawCentredString(W / 2, H / 2 - 6 * mm, en)
        c.setFont('KK', 26)
        c.drawCentredString(W / 2, H / 2 - 22 * mm, clean(w['kk']))
        # 背面下方放一句用到這個字的句型（有的話）
        hit = next((s for s in h['sentences'] if re.search(r'\b' + re.escape(w['en']) + r'\b', s['en'], re.I)), None)
        if hit:
            c.setFillColor(colors.HexColor('#333333'))
            c.setFont('TC', 22)
            c.drawCentredString(W / 2, H / 2 - 48 * mm, clean(hit['en']))
            c.setFillColor(colors.HexColor('#777777'))
            c.setFont('TC', 15)
            c.drawCentredString(W / 2, H / 2 - 60 * mm, clean(hit['zh']))
        c.showPage()
    c.save()
    return len(h['words']) * 2


# ─────────────────────────── 預覽圖（1200×630） ───────────────────────────
def build_topic_preview(path, color, kicker, title, kind_title, blurb, tokens):
    from PIL import Image as PImage, ImageDraw
    W, H = 1200, 630
    im = PImage.new('RGB', (W, H), 'white')
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, W, 150], fill=color)
    d.text((60, 36), kicker, font=_pf(30), fill='white')
    d.text((60, 80), clean(title), font=_pf(48, True), fill='white')
    d.text((60, 190), kind_title, font=_pf(44, True), fill='#222222')
    d.text((60, 255), blurb, font=_pf(26), fill='#555555')
    y, line, lines = 330, [], []
    for tok in tokens:
        if sum(len(t) for t in line) + len(tok) > 46 and line:
            lines.append(line)
            line = []
        line.append(tok)
    if line:
        lines.append(line)
    for ln in lines[:3]:
        d.text((60, y), '　'.join(ln), font=_pf(30), fill='#333333')
        y += 50
    d.rectangle([0, H - 70, W, H], fill='#F4F4F4')
    d.text((60, H - 52), f'english.chparenting.com/downloads　免費下載・{LICENSE}', font=_pf(22), fill='#666666')
    im.save(path, quality=82, optimize=True)


# ─────────────────────────── 主流程 ───────────────────────────
VERB_KINDS = {
    'chart':    (build_verb_chart,    '動詞三態總表', 'chart',     '規則／不規則分頁、可貼教室，附 KK 與例句'),
    'practice': (build_verb_practice, '動詞三態學生練習版', 'worksheet', '三態填空、看中文寫三態、句子改過去式，附解答'),
    'quiz':     (build_verb_quiz,     '動詞三態小考卷', 'assessment', '20 題：選擇 10＋填寫 10，附解答'),
}
HOLIDAY_KINDS = {
    'lesson-plan': (build_holiday_lesson_plan, '老師教案', 'lesson plan', '50 分鐘五段流程、單字句型總表、故事全文'),
    'reader':      (build_holiday_reader,      '學生故事讀本', 'reading', '故事分 5 段可分角色唸、中文對照、單字表、3 個理解問題'),
    'worksheet':   (build_holiday_worksheet,   '學習單', 'worksheet', '單字連連看、句子填空、著色框'),
    'quiz':        (build_holiday_quiz,        '考卷＋解答', 'assessment', '10 題：選擇、配對、閱讀'),
    'flashcards':  (build_holiday_flashcards,  '單字閃卡大圖版', 'flashcards', 'A4 一字一張，正面英文大字、背面中文 KK 句型'),
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', help='verb-forms 或節慶 slug')
    ap.add_argument('--no-manifest', action='store_true')
    args = ap.parse_args()
    data = json.loads((CACHE / 'topics.json').read_text())
    setup_fonts()
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    items = []

    if not args.only or args.only == 'verb-forms':
        d = TOPIC_DIR / 'verb-forms'
        d.mkdir(parents=True, exist_ok=True)
        n = len(data['verbs']['list'])
        for kind, (fn, title, lr, blurb) in VERB_KINDS.items():
            path = d / f'verb-forms-{kind}.pdf'
            pages = fn(data, path)
            prev = PREVIEW_DIR / f'topic-verb-forms-{kind}.jpg'
            build_topic_preview(prev, VERB_COLOR, f'主題素材・動詞三態　{n} 個動詞', '國小常用動詞三態', title, blurb,
                                [f"{v['base']}-{v['past']}-{v['pp']}" for v in data['verbs']['list'] if not v['regular']][:18])
            items.append({'id': f'verb-forms/{kind}', 'topic': 'verb-forms', 'kind': kind, 'path': f'/downloads/topics/verb-forms/verb-forms-{kind}.pdf',
                          'pages': pages, 'bytes': path.stat().st_size, 'preview': f'/downloads/previews/topic-verb-forms-{kind}.jpg',
                          'title': title, 'type': lr, 'blurb': blurb})

    for h in data['holidays']:
        if args.only and args.only not in ('holidays', h['slug']):
            continue
        d = TOPIC_DIR / 'holidays' / h['slug']
        d.mkdir(parents=True, exist_ok=True)
        for kind, (fn, title, lr, blurb) in HOLIDAY_KINDS.items():
            path = d / f"{h['slug']}-{kind}.pdf"
            pages = fn(data, h, path)
            prev = PREVIEW_DIR / f"topic-holiday-{h['slug']}-{kind}.jpg"
            build_topic_preview(prev, h['color'], f"主題素材・節慶教案・{h['grades']}", f"{h['name']} {clean(h['nameEn'])}", title, blurb,
                                [f"{w['en']} {w['zh']}" for w in h['words']])
            items.append({'id': f"holiday/{h['slug']}/{kind}", 'topic': 'holiday', 'holiday': h['slug'], 'kind': kind,
                          'path': f"/downloads/topics/holidays/{h['slug']}/{h['slug']}-{kind}.pdf", 'pages': pages, 'bytes': path.stat().st_size,
                          'preview': f"/downloads/previews/topic-holiday-{h['slug']}-{kind}.jpg", 'title': title, 'type': lr, 'blurb': blurb})

    print(f'主題素材：產出 {len(items)} 份 PDF → {TOPIC_DIR.relative_to(ROOT)}')
    if not args.only and not args.no_manifest:
        MANIFEST.write_text(json.dumps({'generatedAt': data['generatedAt'], 'items': items}, ensure_ascii=False, indent=0) + '\n')
        print(f'清單 → {MANIFEST.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
