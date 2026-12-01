import cairo, math, sys, subprocess, os
from multiprocessing import Pool

W, H, FPS = 1080, 1920, 30
BG = (0.969, 0.953, 0.933)
BROWN = (0.36, 0.25, 0.20)
MUTED = (0.55, 0.48, 0.42)
LINE = (0.84, 0.80, 0.75)
SKIN = (0.96, 0.82, 0.69)
BLUSH = (0.95, 0.65, 0.62)
GOLD = (0.85, 0.68, 0.33)
WHITE = (1, 1, 1)
VEIL = (0.47, 0.60, 0.76)
SERIF, SANS = "DejaVu Serif", "DejaVu Sans"

def rgb(c, a=1):
    return (*c, a)

# ---------- easing ----------
def clamp(x, a=0, b=1): return max(a, min(b, x))
def prog(t, start, dur): return clamp((t - start) / dur)
def ease_out(x): return 1 - (1 - x) ** 3
def ease_back(x):
    c1, c3 = 1.70158, 2.70158
    return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2 if x > 0 else 0

# ---------- text ----------
def font(ctx, fam, size, bold=False, italic=False):
    ctx.select_font_face(fam, cairo.FONT_SLANT_ITALIC if italic else cairo.FONT_SLANT_NORMAL,
                         cairo.FONT_WEIGHT_BOLD if bold else cairo.FONT_WEIGHT_NORMAL)
    ctx.set_font_size(size)

def wrap(ctx, text, maxw):
    lines = []
    for para in text.split("\n"):
        cur = ""
        for w in para.split(" "):
            test = (cur + " " + w).strip()
            if ctx.text_extents(test).x_advance > maxw and cur:
                lines.append(cur); cur = w
            else:
                cur = test
        lines.append(cur)
    return lines

def ctext(ctx, text, cx, y, fam, size, color, alpha=1, bold=False, italic=False,
          maxw=880, lh=1.3, spacing=0):
    """centered wrapped text; y = baseline of first line. returns y after last line"""
    font(ctx, fam, size, bold, italic)
    ctx.set_source_rgba(*color, alpha)
    for line in wrap(ctx, text, maxw):
        if spacing:
            widths = [ctx.text_extents(ch).x_advance for ch in line]
            total = sum(widths) + spacing * (len(line) - 1)
            x = cx - total / 2
            for ch, wd in zip(line, widths):
                ctx.move_to(x, y); ctx.show_text(ch); x += wd + spacing
        else:
            ext = ctx.text_extents(line)
            ctx.move_to(cx - ext.x_advance / 2, y); ctx.show_text(line)
        y += size * lh
    return y

def fade_text(ctx, t, start, *args, rise=24, **kw):
    p = ease_out(prog(t, start, 0.6))
    if p <= 0: return
    args = list(args)
    args[2] = args[2] + (1 - p) * rise   # y
    kw["alpha"] = p
    ctext(ctx, *args, **kw)

# ---------- shapes ----------
def ellipse(ctx, x, y, rx, ry):
    ctx.save(); ctx.translate(x, y); ctx.scale(rx, ry)
    ctx.arc(0, 0, 1, 0, 2 * math.pi); ctx.restore()

def rrect(ctx, x, y, w, h, r):
    ctx.new_sub_path()
    ctx.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    ctx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    ctx.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    ctx.arc(x + r, y + r, r, math.pi, 3 * math.pi / 2)
    ctx.close_path()

def fill_stroke(ctx, fill, stroke=BROWN, lw=4):
    ctx.set_source_rgb(*fill); ctx.fill_preserve()
    ctx.set_source_rgb(*stroke); ctx.set_line_width(lw); ctx.stroke()

def heart(ctx, x, y, s, color, alpha=1):
    if s <= 0.01 or alpha <= 0: return
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s)
    ctx.move_to(0, 12)
    ctx.curve_to(-26, -6, -14, -30, 0, -14)
    ctx.curve_to(14, -30, 26, -6, 0, 12)
    ctx.restore()
    ctx.set_source_rgba(*color, alpha); ctx.fill()

def sparkle(ctx, x, y, r, alpha, color=GOLD):
    if r <= 0: return
    ctx.move_to(x, y - r)
    for i in range(4):
        a = -math.pi / 2 + i * math.pi / 2
        a2 = a + math.pi / 4
        ctx.line_to(x + math.cos(a2) * r * 0.22, y + math.sin(a2) * r * 0.22)
        a3 = a + math.pi / 2
        ctx.line_to(x + math.cos(a3) * r, y + math.sin(a3) * r)
    ctx.close_path()
    ctx.set_source_rgba(*color, alpha); ctx.fill()

def sparkles(ctx, t, pts, start=0):
    for i, (x, y, r) in enumerate(pts):
        p = prog(t, start + i * 0.15, 0.4)
        tw = 0.6 + 0.4 * math.sin(t * 4 + i * 1.7)
        sparkle(ctx, x, y, r * ease_back(p) * tw, 0.9 * p)

def eyes(ctx, x, y, gap, t, seed=0, closed=False):
    blink = (t * 1.0 + seed) % 3.3 < 0.12
    ctx.set_source_rgb(*BROWN)
    for dx in (-gap, gap):
        if closed or blink:
            ctx.set_line_width(5); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
            ctx.arc(x + dx, y - 4, 13, 0.15 * math.pi, 0.85 * math.pi); ctx.stroke()
        else:
            ellipse(ctx, x + dx, y, 9, 12); ctx.fill()
            ctx.set_source_rgb(1, 1, 1); ellipse(ctx, x + dx + 3, y - 4, 3, 3); ctx.fill()
            ctx.set_source_rgb(*BROWN)

def cheeks(ctx, x, y, gap):
    ctx.set_source_rgba(*BLUSH, 0.55)
    for dx in (-gap, gap):
        ellipse(ctx, x + dx, y, 16, 10); ctx.fill()

def smile(ctx, x, y, w=16, lw=4):
    ctx.set_source_rgb(*BROWN); ctx.set_line_width(lw); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.arc(x, y - w * 0.6, w, 0.2 * math.pi, 0.8 * math.pi); ctx.stroke()

def robe(ctx, x, y, top_w, bot_w, h, fill):
    ctx.move_to(x - top_w / 2, y - h)
    ctx.line_to(x + top_w / 2, y - h)
    ctx.curve_to(x + top_w / 2 + 10, y - h * 0.4, x + bot_w / 2, y - 30, x + bot_w / 2, y - 8)
    ctx.curve_to(x + bot_w / 2, y + 4, x - bot_w / 2, y + 4, x - bot_w / 2, y - 8)
    ctx.curve_to(x - bot_w / 2, y - 30, x - top_w / 2 - 10, y - h * 0.4, x - top_w / 2, y - h)
    ctx.close_path()
    fill_stroke(ctx, fill)

def arms(ctx, x, y, h, spread, fill, lift=0):
    for side in (-1, 1):
        ctx.save()
        ctx.translate(x + side * spread, y - h * 0.62)
        ctx.rotate(side * (0.35 + lift))
        ellipse(ctx, 0, 0, 22, 48)
        fill_stroke(ctx, fill)
        ctx.restore()
        ctx.set_source_rgb(*SKIN)

def shadow(ctx, x, y, rx):
    ctx.set_source_rgba(*BROWN, 0.10); ellipse(ctx, x, y + 6, rx, 14); ctx.fill()

# ---------- characters (x,y = feet centre) ----------
def zacharie(ctx, x, y, s, t, mood="neutral"):
    bob = math.sin(t * 2.2) * 4
    shadow(ctx, x, y, 95 * s)
    ctx.save(); ctx.translate(x, y + bob); ctx.scale(s, s)
    robe(ctx, 0, 0, 110, 175, 165, (0.93, 0.89, 0.82))
    ctx.set_source_rgb(*GOLD); ctx.rectangle(-64, -105, 128, 16); ctx.fill()
    arms(ctx, 0, 0, 165, 70, (0.93, 0.89, 0.82))
    hy = -250
    ellipse(ctx, 0, hy, 92, 88); fill_stroke(ctx, SKIN)
    # beard
    ctx.move_to(-78, hy + 5)
    ctx.curve_to(-85, hy + 120, -30, hy + 160, 0, hy + 165)
    ctx.curve_to(30, hy + 160, 85, hy + 120, 78, hy + 5)
    ctx.curve_to(50, hy + 50, -50, hy + 50, -78, hy + 5)
    fill_stroke(ctx, (0.99, 0.98, 0.96), (0.78, 0.74, 0.69), 3)
    # moustache
    ctx.set_source_rgb(0.97, 0.96, 0.93)
    ellipse(ctx, -20, hy + 42, 26, 12); ctx.fill(); ellipse(ctx, 20, hy + 42, 26, 12); ctx.fill()
    # turban
    ctx.move_to(-88, hy - 30)
    ctx.curve_to(-95, hy - 135, 95, hy - 135, 88, hy - 30)
    ctx.curve_to(40, hy - 50, -40, hy - 50, -88, hy - 30)
    fill_stroke(ctx, (0.99, 0.98, 0.95))
    ctx.set_source_rgb(*GOLD); ctx.set_line_width(10)
    ctx.move_to(-84, hy - 52); ctx.curve_to(-30, hy - 70, 30, hy - 70, 84, hy - 52); ctx.stroke()
    eyes(ctx, 0, hy + 5, 32, t, 0.7)
    # brows
    ctx.set_source_rgb(0.75, 0.72, 0.68); ctx.set_line_width(7); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    lift = 10 if mood == "doubt" else 0
    ctx.move_to(-48, hy - 22 - lift * 0.3); ctx.line_to(-18, hy - 26 - lift); ctx.stroke()
    ctx.move_to(48, hy - 22 - lift * 0.3); ctx.line_to(18, hy - 26 - lift); ctx.stroke()
    cheeks(ctx, 0, hy + 28, 52)
    ctx.restore()

def gabriel(ctx, x, y, s, t, glow=1.0):
    fl = math.sin(t * 2.6) * 12
    shadow(ctx, x, y + 40 * s, 70 * s)
    ctx.save(); ctx.translate(x, y + fl - 30 * s); ctx.scale(s, s)
    if glow > 0:
        g = cairo.RadialGradient(0, -200, 20, 0, -200, 330)
        g.add_color_stop_rgba(0, 1, 0.93, 0.70, 0.55 * glow)
        g.add_color_stop_rgba(1, 1, 0.93, 0.70, 0)
        ctx.set_source(g); ctx.arc(0, -200, 330, 0, 2 * math.pi); ctx.fill()
    flap = math.sin(t * 5) * 0.12
    for side in (-1, 1):
        ctx.save(); ctx.translate(side * 50, -130); ctx.rotate(side * (0.55 + flap))
        ctx.move_to(0, 0)
        ctx.curve_to(side * 40, -120, side * 150, -110, side * 140, -20)
        ctx.curve_to(side * 130, 20, side * 110, 30, side * 95, 25)
        ctx.curve_to(side * 90, 55, side * 60, 60, side * 50, 45)
        ctx.curve_to(side * 40, 70, side * 15, 60, 0, 0)
        fill_stroke(ctx, WHITE, (0.86, 0.78, 0.62), 4)
        ctx.restore()
    robe(ctx, 0, 0, 100, 160, 160, WHITE)
    ctx.set_source_rgb(*GOLD); ctx.set_line_width(6)
    ctx.move_to(-76, -12); ctx.line_to(76, -12); ctx.stroke()
    arms(ctx, 0, 0, 160, 64, WHITE)
    hy = -240
    # hair curls
    ctx.set_source_rgb(0.93, 0.78, 0.45)
    for cx, cy, r in [(-70, -30, 32), (70, -30, 32), (-50, -70, 36), (50, -70, 36), (0, -85, 40), (-80, 5, 26), (80, 5, 26)]:
        ctx.arc(cx, hy + cy, r, 0, 2 * math.pi); ctx.fill()
    ellipse(ctx, 0, hy, 85, 82); fill_stroke(ctx, SKIN)
    ctx.set_source_rgb(0.93, 0.78, 0.45)
    ellipse(ctx, -25, hy - 62, 45, 26); ctx.fill(); ellipse(ctx, 28, hy - 60, 42, 24); ctx.fill()
    eyes(ctx, 0, hy + 8, 30, t, closed=True)
    smile(ctx, 0, hy + 46, 14)
    cheeks(ctx, 0, hy + 30, 50)
    # halo
    ctx.set_source_rgb(*GOLD); ctx.set_line_width(10)
    ellipse(ctx, 0, hy - 125 + math.sin(t * 3) * 4, 60, 16); ctx.stroke()
    ctx.restore()

def marie(ctx, x, y, s, t, mood="neutral"):
    bob = math.sin(t * 2.0 + 1) * 4
    shadow(ctx, x, y, 90 * s)
    ctx.save(); ctx.translate(x, y + bob); ctx.scale(s, s)
    hy = -245
    # veil back drape
    ctx.move_to(-105, hy - 10)
    ctx.curve_to(-110, hy - 140, 110, hy - 140, 105, hy - 10)
    ctx.curve_to(115, hy + 120, 120, -40, 95, -60)
    ctx.line_to(-95, -60)
    ctx.curve_to(-120, -40, -115, hy + 120, -105, hy - 10)
    fill_stroke(ctx, VEIL)
    robe(ctx, 0, 0, 104, 168, 165, (0.97, 0.92, 0.85))
    ctx.set_source_rgb(*VEIL); ctx.rectangle(-60, -110, 120, 12); ctx.fill()
    if mood == "yes":   # hands together
        ctx.save(); ctx.translate(0, -112); ellipse(ctx, 0, 0, 26, 34)
        fill_stroke(ctx, SKIN); ctx.restore()
    else:
        arms(ctx, 0, 0, 165, 66, (0.97, 0.92, 0.85))
    ellipse(ctx, 0, hy, 84, 82); fill_stroke(ctx, SKIN)
    # hair
    ctx.set_source_rgb(0.42, 0.28, 0.20)
    ctx.move_to(-78, hy - 10); ctx.curve_to(-70, hy - 80, 70, hy - 80, 78, hy - 10)
    ctx.curve_to(40, hy - 50, -40, hy - 50, -78, hy - 10); ctx.fill()
    # veil front edge
    ctx.set_source_rgb(*VEIL)
    ctx.move_to(-96, hy + 10); ctx.curve_to(-100, hy - 120, 100, hy - 120, 96, hy + 10)
    ctx.curve_to(90, hy - 70, -90, hy - 70, -96, hy + 10); ctx.fill_preserve()
    ctx.set_source_rgb(*BROWN); ctx.set_line_width(4); ctx.stroke()
    eyes(ctx, 0, hy + 10, 30, t, 1.9, closed=(mood == "yes"))
    smile(ctx, 0, hy + 48, 13)
    cheeks(ctx, 0, hy + 32, 50)
    ctx.restore()

def pop(ctx, t, start, x, y, fn, *a, **kw):
    p = prog(t, start, 0.55)
    if p <= 0: return
    sc = max(0.01, ease_back(p))
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.translate(-x, -y)
    ctx.push_group(); fn(ctx, x, y, *a, **kw); ctx.pop_group_to_source()
    ctx.paint_with_alpha(clamp(p * 2)); ctx.restore()

# ---------- bubbles ----------
def bubble(ctx, t, start, text, cx, cy, tx, ty, w=430, size=36, italic=False):
    p = prog(t, start, 0.45)
    if p <= 0: return
    sc = max(0.01, ease_back(p))
    font(ctx, SERIF, size, italic=italic)
    lines = wrap(ctx, text, w - 60)
    h = len(lines) * size * 1.3 + 44
    ctx.save(); ctx.translate(tx, ty); ctx.scale(sc, sc); ctx.translate(-tx, -ty)
    ctx.push_group()
    x0, y0 = cx - w / 2, cy - h / 2
    # tail
    ang = math.atan2(ty - cy, tx - cx)
    px, py = -math.sin(ang) * 22, math.cos(ang) * 22
    ctx.move_to(cx + px, cy + py); ctx.line_to(tx, ty); ctx.line_to(cx - px, cy - py); ctx.close_path()
    rrect(ctx, x0, y0, w, h, 32)
    ctx.set_source_rgb(1, 1, 1); ctx.fill()
    rrect(ctx, x0, y0, w, h, 32)
    ctx.set_source_rgb(*LINE); ctx.set_line_width(3); ctx.stroke()
    ctx.set_source_rgb(1, 1, 1)
    ctx.move_to(cx + px * 0.8, cy + py * 0.8); ctx.line_to(tx, ty); ctx.line_to(cx - px * 0.8, cy - py * 0.8); ctx.close_path()
    ctx.fill_preserve(); ctx.set_source_rgb(*LINE); ctx.stroke()
    rrect(ctx, x0 + 2, y0 + 2, w - 4, h - 4, 30); ctx.set_source_rgb(1, 1, 1); ctx.fill()
    y = y0 + 22 + size * 0.95
    ctx.set_source_rgb(*BROWN); font(ctx, SERIF, size, italic=italic)
    for line in lines:
        e = ctx.text_extents(line); ctx.move_to(cx - e.x_advance / 2, y); ctx.show_text(line); y += size * 1.3
    ctx.pop_group_to_source(); ctx.paint_with_alpha(clamp(p * 2)); ctx.restore()

def big_symbol(ctx, t, start, ch, x, y, size, color=BROWN):
    p = prog(t, start, 0.5)
    if p <= 0: return
    sc = max(0.01, ease_back(p)) * (1 + 0.05 * math.sin(t * 6))
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc)
    font(ctx, SERIF, size, bold=True); ctx.set_source_rgba(*color, p)
    e = ctx.text_extents(ch); ctx.move_to(-e.x_advance / 2, e.height / 2); ctx.show_text(ch)
    ctx.restore()

# ---------- frame chrome ----------
def chrome(ctx, label, t, ref=None):
    ctext(ctx, "✝", W / 2, 250, SANS, 52, MUTED)
    fade_text(ctx, t, 0.1, label, W / 2, 322, SANS, 30, MUTED, spacing=3, rise=10)
    if ref:
        fade_text(ctx, t, 0.6, ref, W / 2, 1545, SANS, 30, MUTED, rise=0)

def captions(ctx, t, start, fr, en, y=1300):
    fade_text(ctx, t, start, fr, W / 2, y, SERIF, 44, BROWN, maxw=860)
    font(ctx, SERIF, 44); n = len(wrap(ctx, fr, 860))
    fade_text(ctx, t, start + 0.3, en, W / 2, y + n * 57 + 22, SERIF, 34, MUTED, italic=True, maxw=860)

# ---------- scenes ----------
def s1(ctx, t):
    chrome(ctx, "ÉTUDE BIBLIQUE · LUC 1", t, "Luc 1:5–38")
    fade_text(ctx, t, 0.0, "Deux annonces.", W / 2, 455, SERIF, 82, BROWN, bold=True, maxw=1000)
    fade_text(ctx, t, 0.7, "Deux réactions.", W / 2, 560, SERIF, 82, BROWN, bold=True, maxw=1000)
    ctx.save(); ctx.translate(0, -60)
    pop(ctx, t, 0.9, 300, 1200, zacharie, 1.0, t)
    pop(ctx, t, 1.3, 780, 1200, marie, 1.0, t)
    big_symbol(ctx, t, 2.0, "?", 430, 790, 90)
    p = prog(t, 2.3, 0.5)
    if p > 0: heart(ctx, 900, 800, 2.4 * ease_back(p), (0.85, 0.45, 0.45), p)
    ctx.restore()
    captions(ctx, t, 2.4, "Un prêtre âgé. Une jeune femme. Le même ange.",
             "An elderly priest. A young woman. The same angel.")

def s2(ctx, t):
    chrome(ctx, "ZACHARIE", t, "Luc 1:13 · 1:18")
    ctx.save(); ctx.translate(0, -60)
    pop(ctx, t, 0.2, 330, 1200, zacharie, 1.05, t, mood="doubt" if t > 3.2 else "neutral")
    pop(ctx, t, 0.6, 790, 1150, gabriel, 0.95, t)
    bubble(ctx, t, 1.3, "« Élisabeth t'enfantera un fils. »", 640, 480, 760, 690, w=520)
    bubble(ctx, t, 3.2, "« À quoi reconnaîtrai-je cela ? »", 400, 640, 330, 760, w=530, italic=True)
    if t > 3.4: big_symbol(ctx, t, 3.4, "?", 470, 840, 80)
    ctx.restore()
    captions(ctx, t, 4.0, "Un homme de foi… qui demande une preuve.",
             "A man of faith… who asks for proof.")

def s3(ctx, t):
    chrome(ctx, "MARIE", t, "Luc 1:31 · 1:38")
    ctx.save(); ctx.translate(0, -60)
    pop(ctx, t, 0.2, 750, 1200, marie, 1.05, t, mood="yes" if t > 3.2 else "neutral")
    pop(ctx, t, 0.6, 290, 1150, gabriel, 0.95, t)
    bubble(ctx, t, 1.3, "« Tu enfanteras un fils, Jésus. »", 440, 480, 320, 690, w=500)
    bubble(ctx, t, 3.2, "« Voici la servante du Seigneur. »", 700, 640, 750, 770, w=470, italic=True)
    if t > 3.5:
        for i, (hx, hy) in enumerate([(930, 920), (990, 840), (905, 790)]):
            p = prog(t, 3.5 + i * 0.25, 0.5)
            heart(ctx, hx, hy - (t - 3.5) * 10, 1.4 * ease_back(p), (0.85, 0.45, 0.45), p * 0.9)
    ctx.restore()
    captions(ctx, t, 4.0, "Elle ne comprend pas tout… mais elle fait confiance.",
             "She doesn't understand everything… but she trusts.")

def s4(ctx, t):
    chrome(ctx, "LE CONTRASTE", t, "Luc 1:18 · Luc 1:38")
    fade_text(ctx, t, 0.1, "Il demande un signe.", W / 2, 455, SERIF, 64, BROWN, bold=True, maxw=1000)
    fade_text(ctx, t, 0.8, "Elle se rend disponible.", W / 2, 545, SERIF, 64, BROWN, bold=True, maxw=1000)
    ctx.save(); ctx.translate(0, -60)
    pop(ctx, t, 0.4, 300, 1190, zacharie, 0.9, t, mood="doubt")
    pop(ctx, t, 1.0, 780, 1190, marie, 0.9, t, mood="yes")
    p = prog(t, 0.9, 0.6)
    if p > 0:
        ctx.set_source_rgba(*LINE, p); ctx.set_line_width(3)
        ctx.move_to(W / 2, 760); ctx.line_to(W / 2, 760 + 450 * ease_out(p)); ctx.stroke()
    big_symbol(ctx, t, 1.4, "?", 300, 700, 80)
    p = prog(t, 1.7, 0.5)
    if p > 0: heart(ctx, 780, 700, 2.3 * ease_back(p), (0.85, 0.45, 0.45), p)
    ctx.restore()
    captions(ctx, t, 2.4, "La foi ne consiste pas à tout comprendre avant d'obéir.",
             "Faith doesn't mean understanding everything before we obey.")

def s5(ctx, t):
    chrome(ctx, "À MÉDITER", t, "Luc 1:37")
    g = prog(t, 0.0, 1.2)
    if g > 0:
        gr = cairo.RadialGradient(W / 2, 940, 40, W / 2, 940, 520)
        gr.add_color_stop_rgba(0, 1, 0.92, 0.70, 0.5 * g); gr.add_color_stop_rgba(1, 1, 0.92, 0.70, 0)
        ctx.set_source(gr); ctx.paint()
    fade_text(ctx, t, 0.1, "Rien n'est impossible", W / 2, 455, SERIF, 72, BROWN, bold=True, maxw=1000)
    fade_text(ctx, t, 0.6, "à Dieu.", W / 2, 555, SERIF, 72, BROWN, bold=True, maxw=1000)
    ctx.save(); ctx.translate(0, -60)
    pop(ctx, t, 0.6, 250, 1200, zacharie, 0.82, t)
    pop(ctx, t, 0.9, W / 2, 1110, gabriel, 0.85, t)
    pop(ctx, t, 1.2, 830, 1200, marie, 0.82, t, mood="yes")
    sparkles(ctx, t, [(170, 720, 26), (920, 700, 30), (330, 860, 18), (760, 830, 20), (540, 650, 22), (980, 950, 16), (110, 980, 18)], 1.0)
    ctx.restore()
    captions(ctx, t, 1.8, "Comme Marie, apprenons à accueillir sa parole avec foi.",
             "Like Mary, may we learn to receive His word in faith.")
    p = prog(t, 3.6, 0.6)
    if p > 0:
        ctx.save(); rrect(ctx, W / 2 - 300, 1580 + (1 - p) * 20, 600, 74, 37)
        ctx.set_source_rgba(*BROWN, p); ctx.fill(); ctx.restore()
        ctext(ctx, "Enregistre pour méditer  ♡", W / 2, 1628 + (1 - p) * 20, SANS, 30, BG, alpha=p, maxw=900)

SLOW = 0.72
SCENES = [(s1, 8.3), (s2, 11.3), (s3, 10.1), (s4, 7.6), (s5, 10.0)]

def frame(i, t):
    fn, dur = SCENES[i]
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    ctx = cairo.Context(surf)
    ctx.set_source_rgb(*BG); ctx.paint()
    rrect(ctx, 50, 50, W - 100, H - 100, 14)
    ctx.set_source_rgb(*LINE); ctx.set_line_width(3); ctx.stroke()
    ctx.push_group()
    fn(ctx, t * SLOW)
    ctx.pop_group_to_source()
    a = 1.0
    if i > 0: a = min(a, t / 0.45)
    if i < len(SCENES) - 1: a = min(a, (dur - t) / 0.45)
    ctx.paint_with_alpha(clamp(a))
    surf.flush()
    return surf

def render_scene(i):
    fn, dur = SCENES[i]
    n = round(dur * FPS)
    tmp, out = f"out/s{i}.tmp.mp4", f"out/s{i}.mp4"
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgra",
                          "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-crf", "18",
                          "-preset", "veryfast", "-pix_fmt", "yuv420p", tmp], stdin=subprocess.PIPE)
    for k in range(n):
        p.stdin.write(bytes(frame(i, k / FPS).get_data()))
    p.stdin.close()
    if p.wait() == 0: os.replace(tmp, out)
    return i

if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    os.makedirs("out", exist_ok=True)
    if sys.argv[1] == "preview":
        for spec in sys.argv[2:]:
            i, t = spec.split("@")
            frame(int(i), float(t)).write_to_png(f"out/prev_{i}_{t}.png")
    else:
        with Pool(2) as pool:
            print(pool.map(render_scene, range(len(SCENES))))
        with open("out/list.txt", "w") as f:
            for i in range(len(SCENES)): f.write(f"file 's{i}.mp4'\n")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", "out/list.txt",
                        "-c", "copy", "-movflags", "+faststart", "out/reel.mp4"], check=True)
