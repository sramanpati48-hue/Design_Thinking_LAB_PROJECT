"""Render PRODUCT-REPORT.md to a typeset PDF in CampusCart's own design language."""
import re, sys, html as H
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (BaseDocTemplate, Frame, PageTemplate, Paragraph,
                                Spacer, Table, TableStyle, KeepTogether, Preformatted)
from reportlab.platypus.flowables import HRFlowable

FONTS = Path(sys.argv[3])
SRC   = Path(sys.argv[1])
OUT   = Path(sys.argv[2])

# ── Type ───────────────────────────────────────────────────────────────────
for name, file in [
    ("Sans",     "InstrumentSans-Regular.ttf"),
    ("Sans-B",   "InstrumentSans-SemiBold.ttf"),
    ("Serif",    "InstrumentSerif-Regular.ttf"),
    ("Serif-I",  "InstrumentSerif-Italic.ttf"),
    ("Mono",     "JetBrainsMono-Regular.ttf"),
    ("Noto",     "NotoSans-Regular.ttf"),
]:
    pdfmetrics.registerFont(TTFont(name, str(FONTS / file)))
# Each family slot needs its OWN registered name. reportlab keeps a reverse
# map from font name to (family, bold, italic); registering one name in two
# slots overwrites that entry, and ps2tt("Sans") then reports italic=1, so
# <b> resolved to the wrong face and every bold phrase rendered as regular.
# Neither Instrument family ships an upright bold or a sans italic, so the
# spare slots alias files that do exist rather than inventing a face.
for alias, file in [
    ("Sans-I",   "InstrumentSans-Regular.ttf"),
    ("Sans-BI",  "InstrumentSans-SemiBold.ttf"),
    ("Serif-B",  "InstrumentSerif-Regular.ttf"),
    ("Serif-BI", "InstrumentSerif-Italic.ttf"),
]:
    pdfmetrics.registerFont(TTFont(alias, str(FONTS / file)))
pdfmetrics.registerFontFamily("Sans", normal="Sans", bold="Sans-B",
                              italic="Sans-I", boldItalic="Sans-BI")
pdfmetrics.registerFontFamily("Serif", normal="Serif", bold="Serif-B",
                              italic="Serif-I", boldItalic="Serif-BI")

from reportlab.lib.fonts import ps2tt
assert ps2tt("Sans") == ("sans", 0, 0), ps2tt("Sans")
assert ps2tt("Serif") == ("serif", 0, 0), ps2tt("Serif")

# ── Palette: the app's own tokens ──────────────────────────────────────────
INK      = colors.HexColor("#15302a")   # text
MUTED    = colors.HexColor("#5c6b65")
MARIGOLD = colors.HexColor("#8a5d09")   # the darkened accent that passes on paper
RULE     = colors.HexColor("#d9d3c4")
WASH     = colors.HexColor("#f4f1e8")   # table header / code surface
EDGE     = colors.HexColor("#e6e0d2")

PAGE_W, PAGE_H = A4
MARGIN_X, MARGIN_T, MARGIN_B = 22*mm, 20*mm, 20*mm
FRAME_W = PAGE_W - 2*MARGIN_X

def style(name, **kw):
    base = dict(fontName="Sans", fontSize=9.6, leading=15.2, textColor=INK,
                alignment=TA_LEFT, spaceBefore=0, spaceAfter=0,
                bulletFontName="Sans", bulletFontSize=9.6)
    base.update(kw)
    return ParagraphStyle(name, **base)

S = {
    "title":  style("title", fontName="Serif", fontSize=30, leading=33, spaceAfter=3),
    "sub":    style("sub", fontName="Serif-I", fontSize=13.5, leading=19, textColor=MUTED, spaceAfter=14),
    "h2":     style("h2", fontName="Serif", fontSize=19, leading=23, spaceBefore=19, spaceAfter=7),
    "h3":     style("h3", fontName="Sans-B", fontSize=10.6, leading=15, spaceBefore=13, spaceAfter=5,
                    textColor=MARIGOLD),
    "body":   style("body", spaceAfter=8.5),
    "bullet": style("bullet", leftIndent=13, bulletIndent=2, spaceAfter=4.5,
                    bulletFontSize=8, bulletOffsetY=-1),
    "num":    style("num", leftIndent=16, bulletIndent=2, spaceAfter=4.5),
    "quote":  style("quote", leftIndent=11, fontSize=9.4, leading=15, textColor=MUTED, spaceAfter=8),
    "cell":   style("cell", fontSize=8.7, leading=12.6),
    "cellh":  style("cellh", fontName="Sans-B", fontSize=8.7, leading=12.6),
}

# ── Glyph fallback ─────────────────────────────────────────────────────────
# reportlab does no font fallback: a character the face lacks is dropped
# silently. That turned "₹300" into "300" — a wrong price, not a cosmetic
# flaw — so every run is checked against the face's cmap and any character it
# lacks is wrapped in the first fallback that has it.
from fontTools.ttLib import TTFont as _TT
_CMAP = {n: set(_TT(str(FONTS / f)).getBestCmap())
         for n, f in [("Sans", "InstrumentSans-Regular.ttf"),
                      ("Serif", "InstrumentSerif-Regular.ttf"),
                      ("Mono", "JetBrainsMono-Regular.ttf"),
                      ("Noto", "NotoSans-Regular.ttf")]}
_CHAIN = ["Noto", "Sans", "Mono"]

def cover(text, primary="Sans"):
    have = _CMAP[primary]
    out, run, cur = [], [], None
    def close():
        if run:
            out.append("".join(run) if cur is None
                       else f'<font face="{cur}">{"".join(run)}</font>')
            run.clear()
    for ch in text:
        if ord(ch) < 128 or ch in have:
            face = None
        else:
            face = next((f for f in _CHAIN if f != primary and ord(ch) in _CMAP[f]), None)
            if face is None:
                raise SystemExit(f"No font carries U+{ord(ch):04X} ({ch!r})")
        if face != cur:
            close(); cur = face
        run.append(ch)
    close()
    return "".join(out)

# ── Inline markup ──────────────────────────────────────────────────────────
def inline(text, primary="Sans"):
    """Markdown inline -> reportlab markup. Code spans are extracted first so
    their contents are never themselves parsed as bold or italic."""
    spans = []
    def stash(m):
        spans.append(m.group(1))
        return f"\x00{len(spans)-1}\x00"
    text = re.sub(r"`([^`]+)`", stash, text)
    text = cover(H.escape(text, quote=False), primary)
    text = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<link href="\2" color="#8a5d09">\1</link>', text)
    text = re.sub(r"\*\*([^*]+)\*\*", r"<b>\1</b>", text)
    text = re.sub(r"(?<![*\w])\*([^*]+)\*(?![*\w])", r"<i>\1</i>", text)
    def pop(m):
        code = H.escape(spans[int(m.group(1))], quote=False)
        return f'<font face="Mono" size="8.5" color="#6a4a06">{code}</font>'
    return re.sub(r"\x00(\d+)\x00", pop, text)

# ── Block parsing ──────────────────────────────────────────────────────────
lines = SRC.read_text().split("\n")
story, i = [], 0
first_h1 = True

def flush_para(buf):
    if buf:
        story.append(Paragraph(inline(" ".join(buf)), S["body"]))
        buf.clear()

buf = []
while i < len(lines):
    ln = lines[i]

    # fenced code
    if ln.startswith("```"):
        flush_para(buf)
        i += 1
        code = []
        while i < len(lines) and not lines[i].startswith("```"):
            code.append(lines[i]); i += 1
        i += 1
        body = "\n".join(code)
        size = 7.4 if max((len(c) for c in code), default=0) > 76 else 8.1
        pre = Preformatted(body, style("code", fontName="Mono", fontSize=size,
                                       leading=size*1.42, textColor=INK))
        tbl = Table([[pre]], colWidths=[FRAME_W])
        tbl.setStyle(TableStyle([
            ("BACKGROUND", (0,0), (-1,-1), WASH),
            ("BOX",        (0,0), (-1,-1), 0.5, EDGE),
            ("LEFTPADDING",(0,0), (-1,-1), 10), ("RIGHTPADDING",(0,0),(-1,-1), 10),
            ("TOPPADDING", (0,0), (-1,-1), 9),  ("BOTTOMPADDING",(0,0),(-1,-1), 9),
        ]))
        story += [Spacer(1, 3), tbl, Spacer(1, 11)]
        continue

    # table
    if ln.startswith("|") and i+1 < len(lines) and re.match(r"^\|[\s:|-]+\|$", lines[i+1]):
        flush_para(buf)
        def cells(row): return [c.strip() for c in row.strip().strip("|").split("|")]
        head = cells(ln); i += 2
        rows = []
        while i < len(lines) and lines[i].startswith("|"):
            rows.append(cells(lines[i])); i += 1
        n = len(head)
        # Column widths. Proportional to content length, but never narrower
        # than the longest single word in the column: reportlab breaks a word
        # that cannot fit, and "Framework" came out as "Frame / work".
        PAD = 14
        def longest_word(col):
            w = 0
            for r in [head] + rows:
                if col >= len(r): continue
                for word in re.sub(r"[`*]", "", r[col]).split():
                    w = max(w, pdfmetrics.stringWidth(word, "Sans-B", 8.7))
            return w + PAD
        floor = [longest_word(c) for c in range(n)]
        weights = [max(len(r[c]) for r in [head]+rows if c < len(r)) for c in range(n)]
        weights = [max(w, 6) ** 0.72 for w in weights]
        total = sum(weights)
        widths = [FRAME_W * w / total for w in weights]
        # Lift every column to its floor, then take the difference back from
        # the columns that have slack, in proportion to how much they have.
        widths = [max(w, f) for w, f in zip(widths, floor)]
        over = sum(widths) - FRAME_W
        if over > 0:
            slack = [max(0.0, w - f) for w, f in zip(widths, floor)]
            pool = sum(slack)
            if pool > 0:
                widths = [w - over * (sl / pool) for w, sl in zip(widths, slack)]
            else:
                widths = [w * FRAME_W / sum(widths) for w in widths]
        elif over < 0:
            widths = [w - over / n for w in widths]
        data = [[Paragraph(inline(c), S["cellh"]) for c in head]]
        data += [[Paragraph(inline(c) if c else "", S["cell"]) for c in r] for r in rows]
        t = Table(data, colWidths=widths, repeatRows=1)
        t.setStyle(TableStyle([
            ("BACKGROUND",  (0,0), (-1,0), WASH),
            ("TEXTCOLOR",   (0,0), (-1,0), INK),
            ("LINEBELOW",   (0,0), (-1,0), 0.7, MARIGOLD),
            ("LINEBELOW",   (0,1), (-1,-2), 0.35, RULE),
            ("BOX",         (0,0), (-1,-1), 0.5, EDGE),
            ("VALIGN",      (0,0), (-1,-1), "TOP"),
            ("LEFTPADDING", (0,0), (-1,-1), 7), ("RIGHTPADDING",(0,0),(-1,-1), 7),
            ("TOPPADDING",  (0,0), (-1,-1), 5.5),("BOTTOMPADDING",(0,0),(-1,-1), 5.5),
        ]))
        story += [Spacer(1, 3), t, Spacer(1, 12)]
        continue

    # headings
    m = re.match(r"^(#{1,3}) (.+)$", ln)
    if m:
        flush_para(buf)
        level, text = len(m.group(1)), m.group(2)
        if level == 1 and first_h1:
            first_h1 = False
            title, _, sub = text.partition(" — ")
            story.append(Paragraph(inline(title, "Serif"), S["title"]))
            if sub:
                story.append(Paragraph(inline(sub, "Serif"), S["sub"]))
            story.append(HRFlowable(width="100%", thickness=1.1, color=MARIGOLD,
                                    spaceBefore=2, spaceAfter=13))
        elif level == 2:
            story.append(KeepTogether([
                Spacer(1, 4),
                HRFlowable(width="100%", thickness=0.5, color=RULE, spaceAfter=9),
                Paragraph(inline(text, "Serif"), S["h2"]),
            ]))
        else:
            story.append(Paragraph(inline(text), S["h3"]))
        i += 1
        continue

    # horizontal rule — section breaks are already drawn above each h2
    if re.match(r"^---+$", ln):
        flush_para(buf); i += 1
        continue

    # blockquote
    if ln.startswith(">"):
        flush_para(buf)
        q = []
        while i < len(lines) and lines[i].startswith(">"):
            q.append(lines[i].lstrip(">").strip()); i += 1
        p = Paragraph(inline(" ".join(x for x in q if x)), S["quote"])
        t = Table([[p]], colWidths=[FRAME_W])
        t.setStyle(TableStyle([
            ("LINEBEFORE",(0,0),(0,-1), 2, MARIGOLD),
            ("LEFTPADDING",(0,0),(-1,-1), 11), ("RIGHTPADDING",(0,0),(-1,-1), 0),
            ("TOPPADDING",(0,0),(-1,-1), 2), ("BOTTOMPADDING",(0,0),(-1,-1), 2),
        ]))
        story += [t, Spacer(1, 9)]
        continue

    # bullets / numbered
    mb = re.match(r"^\s*[-*] (.+)$", ln)
    mn = re.match(r"^\s*(\d+)\. (.+)$", ln)
    if mb or mn:
        flush_para(buf)
        text = (mb or mn).group(2) if mn else mb.group(1)
        cont = []
        i += 1
        while i < len(lines) and lines[i].startswith("  ") and lines[i].strip() \
              and not re.match(r"^\s*([-*]|\d+\.) ", lines[i]):
            cont.append(lines[i].strip()); i += 1
        full = " ".join([text] + cont)
        if mn:
            story.append(Paragraph(inline(full), S["num"],
                                   bulletText=f"{mn.group(1)}."))
        else:
            story.append(Paragraph(inline(full), S["bullet"], bulletText="•"))
        continue

    if not ln.strip():
        flush_para(buf); i += 1; continue

    buf.append(ln.strip()); i += 1

flush_para(buf)

# ── Page furniture ─────────────────────────────────────────────────────────
def furniture(canvas, doc):
    canvas.saveState()
    canvas.setFont("Sans", 7.6)
    canvas.setFillColor(MUTED)
    if doc.page > 1:
        canvas.drawString(MARGIN_X, PAGE_H - MARGIN_T + 9, "CampusCart — Product Report")
    canvas.setStrokeColor(RULE); canvas.setLineWidth(0.4)
    canvas.line(MARGIN_X, MARGIN_B - 7, PAGE_W - MARGIN_X, MARGIN_B - 7)
    canvas.drawCentredString(PAGE_W/2, MARGIN_B - 16, str(doc.page))
    canvas.restoreState()

doc = BaseDocTemplate(str(OUT), pagesize=A4,
                      leftMargin=MARGIN_X, rightMargin=MARGIN_X,
                      topMargin=MARGIN_T, bottomMargin=MARGIN_B,
                      title="CampusCart — Product Report", author="CampusCart",
                      subject="Design thinking lab project")
frame = Frame(MARGIN_X, MARGIN_B, FRAME_W, PAGE_H - MARGIN_T - MARGIN_B, id="body",
              leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
doc.addPageTemplates([PageTemplate(id="main", frames=[frame], onPage=furniture)])
doc.build(story)
print(f"wrote {OUT}")
