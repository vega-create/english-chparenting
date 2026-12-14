#!/usr/bin/env python3
"""
冒險英語下載素材產生器（docs/downloads-plan.md 2C）。

讀 .cache/missions.json（由 scripts/dump-missions.ts 產生），用 reportlab 產出每課的 PDF 到
public/downloads/l{level}/，並寫 src/data/downloads.json 清單給網站讀。

    python3 scripts/gen_downloads.py                 # 全部 240 課、所有版型
    python3 scripts/gen_downloads.py --only l3/m5    # 只產一課（看版型用）
    python3 scripts/gen_downloads.py --kinds lesson-plan,homework

版型（kind）：
    lesson-plan        老師：教案＋課堂流程（2 頁）
    flashcards-large   老師：閃卡大圖版（一字一頁，橫式）
    homework           家長／老師：回家練習單（1 頁）
    coloring           家長：著色圖（有 public/coloring/l{n}-m{id}.png 的課才產）

設計決定（5.4）：白底印刷風、標頭用島色、每頁 QR 連回課程頁、頁尾授權文字。
"""
import argparse
import json
import os
import random
import sys
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (BaseDocTemplate, Frame, Image, KeepTogether, NextPageTemplate,
                                PageBreak, PageTemplate, Paragraph, Spacer, Table, TableStyle)
from reportlab.graphics.barcode import qr
from reportlab.graphics.shapes import Drawing
from reportlab.graphics import renderPDF

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / '.cache'
OUT_DIR = ROOT / 'public' / 'downloads'
MANIFEST = ROOT / 'src' / 'data' / 'downloads.json'
FONT_DIR = ROOT / 'scripts' / 'fonts'
WORDS_IMG = ROOT / 'public' / 'words'
COLORING_DIR = ROOT / 'public' / 'coloring'
SITE = 'https://english.chparenting.com'
BRAND = '冒險英語'
LICENSE = '可用於課堂教學與影印，不得販售或上傳到其他平台'

# 12 島的標頭色（印刷友善、對應 courses.ts 的 Tailwind 色系）
ISLAND_COLORS = {
    1: '#E05A5A', 2: '#EE8A3A', 3: '#D9A21B', 4: '#86B53A', 5: '#2AA5C2', 6: '#3B7DD8',
    7: '#7C5CD6', 8: '#A35BC9', 9: '#3AA86A', 10: '#2E9C8E', 11: '#DF5A8C', 12: '#C7456A',
}
ALL_KINDS = ['lesson-plan', 'flashcards-large', 'homework', 'coloring']

# ─────────────────────────── 字型 ───────────────────────────
def setup_fonts():
    """Noto Sans TC 可變字型 → 用 fontTools 切出 Regular／Bold 兩個靜態檔（快取在 .cache）。
    GitHub runner 沒有中文字型，不內嵌就整頁方塊。fontTools 不在時 Bold 退回 Regular。"""
    CACHE.mkdir(exist_ok=True)
    var, var_latin = FONT_DIR / 'NotoSansTC.ttf', FONT_DIR / 'NotoSans.ttf'
    reg, bold, kk = CACHE / 'NotoSansTC-Regular.ttf', CACHE / 'NotoSansTC-Bold.ttf', CACHE / 'NotoSans-Regular.ttf'
    if not (reg.exists() and bold.exists() and kk.exists()):
        try:
            from fontTools.ttLib import TTFont as FTFont
            from fontTools.varLib import instancer
            for src, path, axes in ((var, reg, {'wght': 400}), (var, bold, {'wght': 700}), (var_latin, kk, {'wght': 400, 'wdth': 100})):
                f = FTFont(str(src))
                instancer.instantiateVariableFont(f, axes, inplace=True)
                f.save(str(path))
            print('字型：已切出 Regular／Bold／Latin 靜態實例')
        except Exception as e:  # noqa: BLE001
            print(f'字型：fontTools 不可用（{e}），Bold 退回 Regular', file=sys.stderr)
            reg, bold, kk = var, var, var_latin
    pdfmetrics.registerFont(TTFont('TC', str(reg)))
    pdfmetrics.registerFont(TTFont('TC-Bold', str(bold)))
    # KK 音標：Noto Sans TC 沒有 IPA 字形（ɛ ɪ ə…會變方塊），改用 Noto Sans（拉丁）
    pdfmetrics.registerFont(TTFont('KK', str(kk)))
    pdfmetrics.registerFontFamily('TC', normal='TC', bold='TC-Bold', italic='TC', boldItalic='TC-Bold')


def S(name, size, leading=None, bold=False, color='#222222', align=TA_LEFT, space_after=0, space_before=0):
    return ParagraphStyle(name, fontName='TC-Bold' if bold else 'TC', fontSize=size,
                          leading=leading or size * 1.45, textColor=colors.HexColor(color),
                          alignment=align, spaceAfter=space_after, spaceBefore=space_before)


import re
# reportlab 不畫 emoji（會變方塊）：印之前把 emoji／符號區段整個拿掉
_EMOJI = re.compile('[\U0001F000-\U0001FFFF\u2600-\u27BF\u2B00-\u2BFF\uFE0F\u200D\u20E3\u2300-\u23FF\u2190-\u21FF\u3030\u303D]')


def clean(s):
    return re.sub(r'  +', ' ', _EMOJI.sub('', s or '')).strip()


def esc(s):
    return clean(s).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


def P(text, style):
    return Paragraph(text, style)


def kk(s, color='#555555'):
    """KK 音標用拉丁字型包起來（Paragraph 內用）。"""
    return f"<font name='KK' color='{color}'>{esc(s)}</font>" if s else ''


# ─────────────────────────── 共用元件 ───────────────────────────
def mission_url(course, m):
    return f"{SITE}/courses/{course['slug']}/mission/{m['id']}"


def qr_drawing(url, size):
    w = qr.QrCodeWidget(url, barLevel='M')
    b = w.getBounds()
    bw, bh = b[2] - b[0], b[3] - b[1]
    d = Drawing(size, size, transform=[size / bw, 0, 0, size / bh, 0, 0])
    d.add(w)
    return d


class LessonDoc(BaseDocTemplate):
    """每頁畫：島色標頭（島名・第 N 課、課名、副標）、右上 QR、頁尾授權。"""

    def __init__(self, path, course, m, subtitle, pagesize=A4, header_h=26 * mm, **kw):
        self.course, self.m, self.subtitle = course, m, subtitle
        self.header_h = header_h
        self.color = colors.HexColor(ISLAND_COLORS[m['level']])
        super().__init__(str(path), pagesize=pagesize, leftMargin=14 * mm, rightMargin=14 * mm,
                         topMargin=header_h + 8 * mm, bottomMargin=16 * mm,
                         title=f"{m['title']} {subtitle}｜{course['island']} 第 {m['id']} 課｜{BRAND}",
                         author=BRAND, subject=LICENSE, **kw)
        W, H = pagesize
        frame = Frame(self.leftMargin, self.bottomMargin, W - self.leftMargin - self.rightMargin,
                      H - self.topMargin - self.bottomMargin, id='body', leftPadding=0, rightPadding=0,
                      topPadding=0, bottomPadding=0)
        self.addPageTemplates([PageTemplate(id='p', frames=[frame], onPage=self._decorate)])

    def _decorate(self, c, doc):
        W, H = doc.pagesize
        m, course = self.m, self.course
        c.saveState()
        # 標頭色帶
        c.setFillColor(self.color)
        c.rect(0, H - self.header_h, W, self.header_h, stroke=0, fill=1)
        c.setFillColor(colors.white)
        c.setFont('TC', 10)
        c.drawString(doc.leftMargin, H - 9 * mm, f"{course['world']}・{course['island']}　第 {m['id']} 課　｜　{self.subtitle}")
        c.setFont('TC-Bold', 16)
        title = clean(m['title'])
        c.drawString(doc.leftMargin, H - 18 * mm, title)
        c.setFont('TC', 11)
        c.drawString(doc.leftMargin + pdfmetrics.stringWidth(title, 'TC-Bold', 16) + 4 * mm, H - 18 * mm, clean(m['titleEn']))
        # QR：白底方塊貼在色帶右側
        qs = self.header_h - 4 * mm
        qx = W - doc.rightMargin - qs
        c.setFillColor(colors.white)
        c.roundRect(qx - 1.5 * mm, H - self.header_h + 0.5 * mm, qs + 3 * mm, qs + 3 * mm, 2, stroke=0, fill=1)
        renderPDF.draw(qr_drawing(mission_url(course, m), qs), c, qx, H - self.header_h + 2 * mm)
        c.setFillColor(colors.white)
        c.setFont('TC', 6.5)
        c.drawRightString(qx - 3 * mm, H - self.header_h + 3 * mm, '掃描看本課影片與遊戲 →')
        # 頁尾
        c.setStrokeColor(colors.HexColor('#DDDDDD'))
        c.setLineWidth(0.5)
        c.line(doc.leftMargin, 11 * mm, W - doc.rightMargin, 11 * mm)
        c.setFillColor(colors.HexColor('#666666'))
        c.setFont('TC', 7.5)
        c.drawString(doc.leftMargin, 6.5 * mm, f"english.chparenting.com ｜ {BRAND} ｜ {LICENSE}")
        c.drawRightString(W - doc.rightMargin, 6.5 * mm, f"第 {doc.page} 頁")
        c.restoreState()


def section_title(text, level):
    st = S('sec', 11.5, bold=True, color=ISLAND_COLORS[level], space_before=4, space_after=3)
    return P(text, st)


def box_table(data, col_widths, header=True, level=1, font_size=9, zebra=True, valign='TOP'):
    t = Table(data, colWidths=col_widths, repeatRows=1 if header else 0)
    style = [
        ('FONTNAME', (0, 0), (-1, -1), 'TC'), ('FONTSIZE', (0, 0), (-1, -1), font_size),
        ('VALIGN', (0, 0), (-1, -1), valign), ('LEADING', (0, 0), (-1, -1), font_size * 1.4),
        ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#CFCFCF')),
        ('TOPPADDING', (0, 0), (-1, -1), 2), ('BOTTOMPADDING', (0, 0), (-1, -1), 2.5),
        ('LEFTPADDING', (0, 0), (-1, -1), 5), ('RIGHTPADDING', (0, 0), (-1, -1), 5),
    ]
    if header:
        style += [('BACKGROUND', (0, 0), (-1, 0), colors.HexColor(ISLAND_COLORS[level])),
                  ('TEXTCOLOR', (0, 0), (-1, 0), colors.white), ('FONTNAME', (0, 0), (-1, 0), 'TC-Bold')]
    if zebra:
        for r in range(1 if header else 0, len(data)):
            if (r - (1 if header else 0)) % 2 == 1:
                style.append(('BACKGROUND', (0, r), (-1, r), colors.HexColor('#F7F7F7')))
    t.setStyle(TableStyle(style))
    return t


# ─────────────────────────── 找一找（Word Search） ───────────────────────────
def word_search(words, level, mission_id):
    """固定種子（level*100+mission）→ 每次建置同一個格子，PDF 才不會每次部署都變。"""
    rng = random.Random(level * 100 + mission_id)
    n = 10 if level <= 2 else 12
    clean = []
    for w in words:
        s = ''.join(ch for ch in w.upper() if 'A' <= ch <= 'Z')
        if 2 <= len(s) <= n and s not in clean:
            clean.append(s)
    clean.sort(key=len, reverse=True)
    grid = [[''] * n for _ in range(n)]
    placed = []
    dirs = [(0, 1), (1, 0), (1, 1)]
    for w in clean[:8]:
        ok = False
        for _ in range(200):
            dr, dc = rng.choice(dirs)
            r0 = rng.randrange(n - (len(w) - 1) * dr)
            c0 = rng.randrange(n - (len(w) - 1) * dc)
            cells = [(r0 + i * dr, c0 + i * dc) for i in range(len(w))]
            if all(grid[r][c] in ('', w[i]) for i, (r, c) in enumerate(cells)):
                for i, (r, c) in enumerate(cells):
                    grid[r][c] = w[i]
                placed.append(w)
                ok = True
                break
        if not ok:
            continue
    for r in range(n):
        for c in range(n):
            if not grid[r][c]:
                grid[r][c] = chr(rng.randrange(65, 91))
    return grid, placed


def word_search_table(grid, cell=5.8 * mm):
    n = len(grid)
    t = Table(grid, colWidths=[cell] * n, rowHeights=[cell] * n)
    t.setStyle(TableStyle([
        ('FONTNAME', (0, 0), (-1, -1), 'TC-Bold'), ('FONTSIZE', (0, 0), (-1, -1), 10),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'), ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#BBBBBB')),
        ('TOPPADDING', (0, 0), (-1, -1), 0), ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
    ]))
    return t


# ─────────────────────────── 版型 1：老師教案 ───────────────────────────
def build_lesson_plan(data, course, m, path):
    L = m['level']
    text = data['lessonPlanText']
    variant = 'l1' if L == 1 else 'l2' if L == 2 else 'grammar' if L >= 7 else 'default'
    seg_list = text['segmentVariants'][variant]
    segs = {s['key']: s for s in seg_list}
    total_min = sum(s['minutes'] for s in seg_list)
    body = S('body', 9, color='#222222')
    small = S('small', 8, color='#555555')
    en = S('en', 9.5, bold=True)
    zh = S('zh', 8.5, color='#444444')
    story = []

    # 課程摘要列
    n_words, n_sent = len(m['words']), len(m['sentences'])
    focus = m['focus'] or f"主題：{m['theme']}"
    phon = '、'.join(x for x in m['phonicsLetters'] if x and x != 'review') or '—'
    summary = [[P(f"<b>學習目標</b>　{esc(focus)}", body),
                P(f"<b>單字</b> {n_words} 個　<b>句型</b> {n_sent} 句　<b>自然發音</b> {esc(phon)}　<b>時間</b> {total_min} 分鐘", body)]]
    st = Table(summary, colWidths=[None, 72 * mm])
    st.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
                            ('LEFTPADDING', (0, 0), (-1, -1), 0), ('LINEBELOW', (0, 0), (-1, 0), 0.6, colors.HexColor(ISLAND_COLORS[L]))]))
    story += [st, Spacer(1, 3 * mm)]

    def steps_para(seg, extra=None):
        lines = []
        goal = (m['goal'] or '完成本課任務').rstrip('。')
        for i, s in enumerate(seg['steps'], 1):
            lines.append(f"{i}. {esc(s.replace('{goal}', goal))}")
        if extra:
            lines.append('')
            lines += extra
        return P('<br/>'.join(lines), body)

    def seg_cell(seg):
        return P(f"<b>{esc(seg['title'])}</b><br/><font size=8 color='#666666'>{seg['minutes']} 分鐘</font>", S('sc', 10, align=TA_CENTER))

    # 暖身：故事對白 3 行（或影片）
    warm_extra = []
    if m['videoUrl']:
        warm_extra.append('<font color="#666666">本課有影片，掃右上 QR 即可播放。</font>')
    for s in m['story'][:3]:
        warm_extra.append(f"<b>{esc(s['characterName'])}:</b> {esc(s['dialogue'])}　<font color='#777777'>{esc(s['dialogueZh'])}</font>")
    # 單字：en 中文 KK（兩欄塞成一段）
    wparts = []
    for w in m['words']:
        snd = ' ' + kk(w['phonicsSound'], '#777777') if w['phonicsSound'] else ''
        wparts.append(f"<b>{esc(w['en'])}</b> {esc(w['zh'])} {kk(w['kk'])}{snd}")
    words_extra = ['　｜　'.join(wparts[i:i + 2]) for i in range(0, len(wparts), 2)]
    # 對話：videoScript 4 行 + 句型 6 句
    dia_extra = []
    for v in m['videoScript'][:4]:
        dia_extra.append(f"<b>{esc(v['speaker'])}:</b> {esc(v['line'])}　<font color='#777777'>{esc(v['lineZh'])}</font>")
    dia_extra.append("<font color='#666666'>替換練習：</font>" + '　/　'.join(esc(s['en']) for s in m['sentences']))
    # 遊戲
    game_extra = [f"<font color='#666666'>口說延伸：</font>{esc(m['talkTimePrompts'][0])}" if m['talkTimePrompts'] else '']

    rows = [[P('<b>段落</b>', S('h', 9, align=TA_CENTER, color='#FFFFFF')), P('<b>怎麼帶・用什麼</b>', S('h', 9, color='#FFFFFF'))],
            [seg_cell(segs['warmup']), steps_para(segs['warmup'], warm_extra)],
            [seg_cell(segs['words']), steps_para(segs['words'], words_extra)],
            [seg_cell(segs['dialogue']), steps_para(segs['dialogue'], dia_extra)],
            [seg_cell(segs['game']), steps_para(segs['game'], game_extra)],
            [seg_cell(segs['wrap']), steps_para(segs['wrap'])]]
    t = Table(rows, colWidths=[22 * mm, None], repeatRows=1)
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor(ISLAND_COLORS[L])),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#CFCFCF')),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'), ('VALIGN', (0, 1), (0, -1), 'MIDDLE'),
        ('BACKGROUND', (0, 1), (0, -1), colors.HexColor('#F4F4F4')),
        ('TOPPADDING', (0, 0), (-1, -1), 4), ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
    ]))
    story.append(t)
    story.append(Spacer(1, 3 * mm))

    tip = m['tip'] or text['islandTips'].get(str(L)) or text['islandTips'].get(L) or ''
    story.append(P(f"<b>教學提醒</b>　{esc(tip)}", body))
    story.append(Spacer(1, 1.5 * mm))
    story.append(P(f"<b>課後作業</b>　{esc(text['homeworkNote'])}（回家練習單：{SITE}/downloads/parents/{course['slug']}/m{m['id']}-homework）", small))
    nxt = next((x for x in data['missions'] if x['level'] == L and x['id'] == m['id'] + 1), None)
    if nxt:
        story.append(P(f"<b>下一課</b>　第 {nxt['id']} 課「{esc(nxt['title'])}」，教案每週四在 {SITE}/downloads/teachers 上新。", small))

    # ── 第 2 頁：總表 ──
    story.append(PageBreak())
    story.append(section_title('單字總表', L))
    has_sound = any(w['phonicsSound'] for w in m['words'])
    wrows = [['單字', 'KK 音標', '中文'] + (['自然發音'] if has_sound else []) + ['例句']]
    cell = S('cell', 8.5, leading=11)
    for w in m['words']:
        ex = esc(w['exampleSentence']) if w['exampleSentence'].lower() != w['en'].lower() else '—'
        if ex != '—' and w['exampleZh'] and w['exampleZh'] != w['zh']:
            ex += f"　<font color='#777777'>{esc(w['exampleZh'])}</font>"
        row = [P(f"<b>{esc(w['en'])}</b>", cell), P(kk(w['kk'], '#222222'), cell), P(esc(w['zh']), cell)]
        if has_sound:
            row.append(P(kk(w['phonicsSound']) or '—', cell))
        row.append(P(ex, cell))
        wrows.append(row)
    widths = [30 * mm, 27 * mm, 22 * mm] + ([18 * mm] if has_sound else []) + [None]
    story.append(box_table(wrows, widths, level=L, font_size=8.5))
    story.append(Spacer(1, 2.5 * mm))

    story.append(section_title('句型總表', L))
    srows = [['英文', '中文']] + [[P(esc(s['en']), en), P(esc(s['zh']), zh)] for s in m['sentences']]
    story.append(box_table(srows, [None, 60 * mm], level=L, font_size=8.5))
    story.append(Spacer(1, 2.5 * mm))

    grid, placed = word_search([w['en'] for w in m['words']], L, m['id'])
    ws_title = section_title('遊戲：找一找（Word Search）', L)
    hint = P('橫、直、斜向右下都有。要找的字：' + '、'.join(f"<b>{p.lower()}</b>" for p in placed) +
             f"<br/><br/><font color='#666666'>口說延伸（口試題）：</font><br/>" +
             '<br/>'.join(f"• {esc(p)}" for p in m['talkTimePrompts']), S('hint', 9, leading=14))
    gt = Table([[word_search_table(grid), hint]], colWidths=[len(grid) * 5.8 * mm + 4 * mm, None])
    gt.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 0)]))
    story += [ws_title, gt]

    doc = LessonDoc(path, course, m, f'老師教案・{total_min} 分鐘課堂流程')
    doc.build(story)
    return doc.page


# ─────────────────────────── 版型 2：老師閃卡大圖版 ───────────────────────────
def word_image(en):
    p = WORDS_IMG / f"{re.sub(r'[^a-z]', '', en.lower())}.png"
    return p if p.exists() else None


def build_flashcards_large(data, course, m, path):
    """A4 橫式，一字兩頁（正面：圖＋英文大字；背面：中文、KK、例句），雙面列印對摺就是一張卡。
    無圖單字（約 13%）正面改成大字＋KK。"""
    L = m['level']
    W, H = landscape(A4)
    c = __import__('reportlab.pdfgen.canvas', fromlist=['Canvas']).Canvas(str(path), pagesize=landscape(A4))
    c.setTitle(f"{clean(m['title'])} 閃卡大圖版｜{course['island']} 第 {m['id']} 課｜{BRAND}")
    c.setAuthor(BRAND)
    col = colors.HexColor(ISLAND_COLORS[L])
    url = mission_url(course, m)

    def frame(label):
        c.setStrokeColor(col)
        c.setLineWidth(2)
        c.roundRect(10 * mm, 10 * mm, W - 20 * mm, H - 20 * mm, 6 * mm, stroke=1, fill=0)
        c.setFillColor(col)
        c.setFont('TC', 9)
        c.drawString(16 * mm, H - 16 * mm, f"{course['island']}・第 {m['id']} 課　{clean(m['title'])}　{label}")
        c.setFillColor(colors.HexColor('#777777'))
        c.setFont('TC', 7.5)
        c.drawString(16 * mm, 13 * mm, f"english.chparenting.com ｜ {BRAND} ｜ {LICENSE}")
        renderPDF.draw(qr_drawing(url, 14 * mm), c, W - 32 * mm, 12 * mm)

    def fit_font(text, font, max_size, max_w):
        size = max_size
        while size > 20 and pdfmetrics.stringWidth(text, font, size) > max_w:
            size -= 4
        return size

    for w in m['words']:
        # 正面
        frame('正面')
        img = word_image(w['en'])
        en = clean(w['en'])
        if img:
            iw = ih = 95 * mm
            c.drawImage(str(img), (W - iw) / 2, H / 2 - 18 * mm, iw, ih, mask='auto', preserveAspectRatio=True, anchor='c')
            fs = fit_font(en, 'TC-Bold', 72, W - 60 * mm)
            c.setFillColor(colors.HexColor('#222222'))
            c.setFont('TC-Bold', fs)
            c.drawCentredString(W / 2, 32 * mm, en)
        else:
            fs = fit_font(en, 'TC-Bold', 120, W - 60 * mm)
            c.setFillColor(colors.HexColor('#222222'))
            c.setFont('TC-Bold', fs)
            c.drawCentredString(W / 2, H / 2 - 8 * mm, en)
            if w['kk']:
                c.setFont('KK', 30)
                c.setFillColor(colors.HexColor('#666666'))
                c.drawCentredString(W / 2, H / 2 - 32 * mm, clean(w['kk']))
        c.showPage()
        # 背面
        frame('背面')
        c.setFillColor(colors.HexColor('#222222'))
        c.setFont('TC-Bold', 64)
        c.drawCentredString(W / 2, H / 2 + 22 * mm, clean(w['zh']))
        c.setFillColor(colors.HexColor('#555555'))
        c.setFont('TC-Bold', 36)
        c.drawCentredString(W / 2, H / 2 - 6 * mm, en)
        if w['kk']:
            c.setFont('KK', 26)
            c.drawCentredString(W / 2, H / 2 - 22 * mm, clean(w['kk']))
        if w['exampleSentence'] and w['exampleSentence'].lower() != w['en'].lower():
            c.setFillColor(colors.HexColor('#333333'))
            c.setFont('TC', 22)
            c.drawCentredString(W / 2, H / 2 - 48 * mm, clean(w['exampleSentence']))
            if w['exampleZh']:
                c.setFillColor(colors.HexColor('#777777'))
                c.setFont('TC', 15)
                c.drawCentredString(W / 2, H / 2 - 60 * mm, clean(w['exampleZh']))
        c.showPage()
    c.save()
    return len(m['words']) * 2


# ─────────────────────────── 版型 3：回家練習單 ───────────────────────────
def four_lines(width, rows=1, row_h=11 * mm):
    """四線格（英文書寫練習）。"""
    from reportlab.platypus import Flowable

    class FourLines(Flowable):
        def __init__(self):
            super().__init__()
            self.width, self.height = width, rows * row_h

        def draw(self):
            c = self.canv
            for r in range(rows):
                y0 = self.height - r * row_h
                for i, dash in enumerate((False, True, False, False)):
                    y = y0 - i * (row_h / 3.6) - 1
                    c.setStrokeColor(colors.HexColor('#9FB3D9' if i in (0, 3) else '#C7D3EA'))
                    c.setLineWidth(0.6)
                    c.setDash([2, 2] if dash else [])
                    c.line(0, y, width, y)
                c.setDash([])
    return FourLines()


def build_homework(data, course, m, path):
    """一頁 A4：單字表、三句句型、一個小任務、家長簽名欄、大 QR。老師發回家或家長自己印。"""
    L = m['level']
    body = S('body', 10)
    story = []
    story.append(P(f"<b>本週學到</b>　{esc(m['focus'] or m['theme'])}", S('intro', 10.5, color='#333333', space_after=4)))

    story.append(section_title('① 今天的單字：請孩子看英文說中文，再看中文說英文', L))
    words = m['words']
    half = (len(words) + 1) // 2
    cell = S('cell', 10, leading=14)
    rows = []
    for i in range(half):
        row = []
        for w in (words[i], words[i + half] if i + half < len(words) else None):
            if w:
                row += [P(f"<b>{esc(w['en'])}</b> {kk(w['kk'])}", cell), P(esc(w['zh']), cell), P('□ 會了', S('chk', 8.5, color='#888888'))]
            else:
                row += ['', '', '']
        rows.append(row)
    t = Table(rows, colWidths=[44 * mm, 27 * mm, 17 * mm] * 2)
    t.setStyle(TableStyle([('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#DDDDDD')), ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                           ('TOPPADDING', (0, 0), (-1, -1), 3), ('BOTTOMPADDING', (0, 0), (-1, -1), 3)]))
    story += [t, Spacer(1, 3 * mm)]

    story.append(section_title('② 三句話：爸媽唸中文，孩子說英文（說不出來爸媽先說一次，孩子跟一次）', L))
    srows = [[P(f"<b>{esc(s['en'])}</b>", S('en', 11)), P(esc(s['zh']), S('zh', 9.5, color='#555555'))] for s in m['sentences'][:3]]
    st = Table(srows, colWidths=[None, 62 * mm])
    st.setStyle(TableStyle([('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#DDDDDD')), ('TOPPADDING', (0, 0), (-1, -1), 4), ('BOTTOMPADDING', (0, 0), (-1, -1), 4)]))
    story += [st, Spacer(1, 3 * mm)]

    story.append(section_title('③ 寫寫看：把今天最喜歡的兩個單字寫在四線格裡', L))
    story += [four_lines(182 * mm, rows=2, row_h=13 * mm), Spacer(1, 4 * mm)]

    task = m['talkTimePrompts'][0] if m['talkTimePrompts'] else '用今天的單字說一句話。'
    story.append(section_title('④ 開口任務：做到就打勾', L))
    story.append(P(f"□ 對爸媽說：<b>{esc(task)}</b><br/>□ 打開網站這一課（掃右邊 QR），聽一次影片或故事，跟著念一遍。", S('task', 10.5, leading=17)))
    story.append(Spacer(1, 5 * mm))

    sig = Table([[P('家長簽名：______________________　日期：______________', S('sig', 10.5)),
                  qr_drawing(mission_url(course, m), 30 * mm)]], colWidths=[None, 34 * mm])
    sig.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'MIDDLE'), ('LEFTPADDING', (0, 0), (-1, -1), 0)]))
    story.append(sig)
    story.append(P('掃 QR 回到網站看這一課的影片、玩遊戲；下一課的練習單每週四在 english.chparenting.com/downloads 上新。', S('note', 8.5, color='#777777')))

    doc = LessonDoc(path, course, m, '回家練習單・親子 10 分鐘')
    doc.build(story)
    return doc.page


# ─────────────────────────── 版型 4：著色圖 ───────────────────────────
def build_coloring(data, course, m, path):
    """A4 直式：線稿大圖（public/coloring/l{n}-m{id}.png，AI 批次生、Vega 抽查）、單字英中、四線格一行、QR。
    沒有線稿的課不產（回 None）。"""
    png = COLORING_DIR / f"l{m['level']}-m{m['id']}.png"
    if not png.exists():
        return None
    L = m['level']
    prompts = data.get('coloringWords', {}).get(f"l{L}-m{m['id']}")
    words = prompts or [{'en': w['en'], 'zh': w['zh']} for w in m['words'][:2]]
    story = []
    size = 150 * mm
    img = Image(str(png), width=size, height=size, kind='proportional')
    img.hAlign = 'CENTER'
    story += [img, Spacer(1, 4 * mm)]
    label = '　　'.join(f"<b>{esc(w['en'])}</b> <font size=14 color='#555555'>{esc(w['zh'])}</font>" for w in words)
    story.append(P(label, S('cw', 26, leading=34, align=TA_CENTER)))
    story.append(Spacer(1, 4 * mm))
    story.append(P('寫寫看：', S('lbl', 10, color='#666666')))
    story.append(four_lines(182 * mm, rows=1, row_h=14 * mm))
    story.append(Spacer(1, 3 * mm))
    story.append(P('塗好顏色後，掃右上角 QR 到網站聽這個字怎麼念。', S('note', 9, color='#777777', align=TA_CENTER)))
    doc = LessonDoc(path, course, m, '著色圖・塗完掃 QR 聽發音')
    doc.build(story)
    return doc.page


# ─────────────────────────── 預覽圖（素材獨立頁的 OG 圖，1200×630）───────────────────────────
PREVIEW_DIR = OUT_DIR / 'previews'
_pil_fonts = {}


def _pf(size, bold=False):
    from PIL import ImageFont
    key = (size, bold)
    if key not in _pil_fonts:
        _pil_fonts[key] = ImageFont.truetype(str(CACHE / ('NotoSansTC-Bold.ttf' if bold else 'NotoSansTC-Regular.ttf')), size)
    return _pil_fonts[key]


def build_preview(course, m, kind, path):
    """用 Pillow 直接畫（不依賴 poppler）：島色帶、課名、素材種類、單字列。"""
    from PIL import Image as PImage, ImageDraw
    W, H = 1200, 630
    col = ISLAND_COLORS[m['level']]
    im = PImage.new('RGB', (W, H), 'white')
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, W, 150], fill=col)
    d.text((60, 36), f"{course['world']}・{course['island']}　第 {m['id']} 課", font=_pf(30), fill='white')
    d.text((60, 80), clean(m['title']), font=_pf(48, True), fill='white')
    d.text((60, 190), KIND_META[kind]['title'], font=_pf(44, True), fill='#222222')
    d.text((60, 255), f"{clean(m['titleEn'])}　｜　{KIND_META[kind]['blurb']}", font=_pf(26), fill='#555555')
    y = 330
    line, lines = [], []
    for w in m['words']:
        token = f"{clean(w['en'])} {clean(w['zh'])}"
        if sum(len(t) for t in line) + len(token) > 46 and line:
            lines.append(line)
            line = []
        line.append(token)
    if line:
        lines.append(line)
    for ln in lines[:3]:
        d.text((60, y), '　'.join(ln), font=_pf(30), fill='#333333')
        y += 50
    d.rectangle([0, H - 70, W, H], fill='#F4F4F4')
    d.text((60, H - 52), f"english.chparenting.com/downloads　免費下載・{LICENSE}", font=_pf(22), fill='#666666')
    # 右側放島圖
    img_rel = course.get('image')
    if img_rel:
        ip = ROOT / 'public' / img_rel.lstrip('/')
        if ip.exists():
            try:
                isl = PImage.open(ip).convert('RGBA')
                isl.thumbnail((300, 300))
                im.paste(isl, (W - isl.width - 60, 170), isl)
            except Exception:  # noqa: BLE001
                pass
    im.save(path, quality=82, optimize=True)


# ─────────────────────────── 主流程 ───────────────────────────
BUILDERS = {'lesson-plan': build_lesson_plan, 'flashcards-large': build_flashcards_large, 'homework': build_homework, 'coloring': build_coloring}
KIND_META = {
    'lesson-plan': {'role': 'teacher', 'title': '老師教案＋課堂流程', 'type': 'lesson plan', 'blurb': '50 分鐘五段流程、單字句型總表、字謎'},
    'flashcards-large': {'role': 'teacher', 'title': '閃卡大圖版', 'type': 'flashcards', 'blurb': 'A4 一字一張，正面圖＋英文、背面中文 KK 例句'},
    'homework': {'role': 'parent', 'title': '回家練習單', 'type': 'worksheet', 'blurb': '單字、三句話、四線格、開口任務、家長簽名'},
    'coloring': {'role': 'parent', 'title': '著色圖', 'type': 'worksheet', 'blurb': '線稿、單字、四線格，塗完掃 QR 聽發音'},
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', help='只產一課，如 l3/m5')
    ap.add_argument('--kinds', default=','.join(ALL_KINDS))
    ap.add_argument('--no-manifest', action='store_true', help='不改寫 src/data/downloads.json（看版型用）')
    args = ap.parse_args()
    kinds = [k for k in args.kinds.split(',') if k in BUILDERS]

    data = json.loads((CACHE / 'missions.json').read_text())
    cp = CACHE / 'coloring-prompts.json'
    data['coloringWords'] = {it['id']: it['words'] for it in json.loads(cp.read_text())} if cp.exists() else {}
    courses = {c['level']: c for c in data['courses']}
    missions = data['missions']
    if args.only:
        lv, mid = args.only.lower().lstrip('l').split('/m')
        missions = [m for m in missions if m['level'] == int(lv) and m['id'] == int(mid)]
    setup_fonts()

    items = []
    for m in missions:
        course = courses[m['level']]
        d = OUT_DIR / f"l{m['level']}"
        d.mkdir(parents=True, exist_ok=True)
        for kind in kinds:
            path = d / f"m{m['id']}-{kind}.pdf"
            pages = BUILDERS[kind](data, course, m, path)
            if pages is None:
                continue
            PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
            build_preview(course, m, kind, PREVIEW_DIR / f"l{m['level']}-m{m['id']}-{kind}.jpg")
            items.append({'id': f"l{m['level']}/m{m['id']}-{kind}", 'kind': kind, 'level': m['level'], 'mission': m['id'],
                          'path': f"/downloads/l{m['level']}/m{m['id']}-{kind}.pdf", 'pages': pages, 'bytes': path.stat().st_size,
                          'preview': f"/downloads/previews/l{m['level']}-m{m['id']}-{kind}.jpg",
                          'role': KIND_META[kind]['role'], 'title': KIND_META[kind]['title'], 'type': KIND_META[kind]['type']})
    print(f'產出 {len(items)} 份 PDF → {OUT_DIR.relative_to(ROOT)}')
    if not args.only and not args.no_manifest:
        MANIFEST.write_text(json.dumps({'generatedAt': data['generatedAt'], 'items': items}, ensure_ascii=False, indent=0) + '\n')
        print(f'清單 → {MANIFEST.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
