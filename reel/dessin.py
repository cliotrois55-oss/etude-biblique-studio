"""Outils de dessin Cairo communs aux Reels (repris tels quels de reel_luc1.py)."""
import math
import cairo

W, H, FPS = 1080, 1920, 30
BG = (0.969, 0.953, 0.933)       # #F7F3EE
BROWN = (0.36, 0.25, 0.20)       # #5C4033
MUTED = (0.55, 0.48, 0.42)       # #8C7B6B
LINE = (0.84, 0.80, 0.75)        # #D6CBBF
SKIN = (0.96, 0.82, 0.69)
BLUSH = (0.95, 0.65, 0.62)
GOLD = (0.85, 0.68, 0.33)
WHITE = (1, 1, 1)
VEIL = (0.47, 0.60, 0.76)
HEART = (0.85, 0.45, 0.45)
SERIF, SANS = "DejaVu Serif", "DejaVu Sans"

# Zone sûre : Instagram couvre le bas de l'écran (légende, boutons).
BAS_INTERDIT = 350


# ---------- easing ----------
def clamp(x, a=0, b=1): return max(a, min(b, x))
def prog(t, start, dur): return clamp((t - start) / dur)
def ease_out(x): return 1 - (1 - x) ** 3
def ease_back(x):
    c1, c3 = 1.70158, 2.70158
    return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2 if x > 0 else 0


# ---------- texte ----------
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
    """Texte centré et coupé ; y = ligne de base de la 1re ligne. Renvoie y après la dernière ligne."""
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


def nb_lignes(ctx, text, fam, size, maxw, bold=False, italic=False):
    font(ctx, fam, size, bold, italic)
    return len(wrap(ctx, text, maxw))


def fade_text(ctx, t, start, *args, rise=24, **kw):
    p = ease_out(prog(t, start, 0.6))
    if p <= 0: return
    args = list(args)
    args[2] = args[2] + (1 - p) * rise   # y
    kw["alpha"] = p
    ctext(ctx, *args, **kw)


# ---------- formes ----------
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


def pop(ctx, t, start, x, y, fn, *a, **kw):
    p = prog(t, start, 0.55)
    if p <= 0: return
    sc = max(0.01, ease_back(p))
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.translate(-x, -y)
    ctx.push_group(); fn(ctx, x, y, *a, **kw); ctx.pop_group_to_source()
    ctx.paint_with_alpha(clamp(p * 2)); ctx.restore()


# ---------- bulles ----------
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


# ---------- habillage de la scène ----------
def chrome(ctx, label, t, ref=None):
    ctext(ctx, "✝", W / 2, 250, SANS, 52, MUTED)
    fade_text(ctx, t, 0.1, label, W / 2, 322, SANS, 30, MUTED, spacing=3, rise=10)
    if ref:
        fade_text(ctx, t, 0.6, ref, W / 2, 1545, SANS, 30, MUTED, rise=0)


def captions(ctx, t, start, fr, en, y=1300):
    fade_text(ctx, t, start, fr, W / 2, y, SERIF, 44, BROWN, maxw=860)
    font(ctx, SERIF, 44); n = len(wrap(ctx, fr, 860))
    fade_text(ctx, t, start + 0.3, en, W / 2, y + n * 57 + 22, SERIF, 34, MUTED, italic=True, maxw=860)
