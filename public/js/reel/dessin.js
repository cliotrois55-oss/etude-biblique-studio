// Outils de dessin du Reel — transcription de reel/dessin.py (garder les deux identiques).

export const W = 1080, H = 1920, FPS = 30;
export const BG = [0.969, 0.953, 0.933];
export const BROWN = [0.36, 0.25, 0.20];
export const MUTED = [0.55, 0.48, 0.42];
export const LINE = [0.84, 0.80, 0.75];
export const SKIN = [0.96, 0.82, 0.69];
export const BLUSH = [0.95, 0.65, 0.62];
export const GOLD = [0.85, 0.68, 0.33];
export const WHITE = [1, 1, 1];
export const VEIL = [0.47, 0.60, 0.76];
export const HEART = [0.85, 0.45, 0.45];
export const SERIF = "DejaVu Serif", SANS = "DejaVu Sans";
const PI = Math.PI;

// ---------- easing ----------
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const prog = (t, start, dur) => clamp((t - start) / dur);
export const ease_out = (x) => 1 - (1 - x) ** 3;
export function ease_back(x) {
  const c1 = 1.70158, c3 = 2.70158;
  return x > 0 ? 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2 : 0;
}

// ---------- texte ----------
export function font(ctx, fam, size, { bold = false, italic = false } = {}) {
  ctx.select_font_face(fam, italic, bold);
  ctx.set_font_size(size);
}

export function wrap(ctx, text, maxw) {
  const lines = [];
  for (const para of text.split("\n")) {
    let cur = "";
    for (const w of para.split(" ")) {
      const test = (cur + " " + w).trim();
      if (ctx.text_extents(test).x_advance > maxw && cur) { lines.push(cur); cur = w; }
      else cur = test;
    }
    lines.push(cur);
  }
  return lines;
}

// Texte centré et coupé ; y = ligne de base de la 1re ligne. Renvoie y après la dernière ligne.
export function ctext(ctx, text, cx, y, fam, size, color,
  { alpha = 1, bold = false, italic = false, maxw = 880, lh = 1.3, spacing = 0 } = {}) {
  font(ctx, fam, size, { bold, italic });
  ctx.set_source_rgba(...color, alpha);
  for (const line of wrap(ctx, text, maxw)) {
    if (spacing) {
      const chars = [...line];
      const widths = chars.map((ch) => ctx.text_extents(ch).x_advance);
      const total = widths.reduce((s, w) => s + w, 0) + spacing * (chars.length - 1);
      let x = cx - total / 2;
      chars.forEach((ch, i) => { ctx.show_text_at(ch, x, y); x += widths[i] + spacing; });
    } else {
      const ext = ctx.text_extents(line);
      ctx.show_text_at(line, cx - ext.x_advance / 2, y);
    }
    y += size * lh;
  }
  return y;
}

export function nb_lignes(ctx, text, fam, size, maxw, opts = {}) {
  font(ctx, fam, size, opts);
  return wrap(ctx, text, maxw).length;
}

export function fade_text(ctx, t, start, text, cx, y, fam, size, color, opts = {}) {
  const { rise = 24, ...kw } = opts;
  const p = ease_out(prog(t, start, 0.6));
  if (p <= 0) return;
  ctext(ctx, text, cx, y + (1 - p) * rise, fam, size, color, { ...kw, alpha: p });
}

// ---------- formes ----------
export function ellipse(ctx, x, y, rx, ry) {
  ctx.save(); ctx.translate(x, y); ctx.scale(rx, ry);
  ctx.arc(0, 0, 1, 0, 2 * PI); ctx.restore();
}

export function rrect(ctx, x, y, w, h, r) {
  ctx.new_sub_path();
  ctx.arc(x + w - r, y + r, r, -PI / 2, 0);
  ctx.arc(x + w - r, y + h - r, r, 0, PI / 2);
  ctx.arc(x + r, y + h - r, r, PI / 2, PI);
  ctx.arc(x + r, y + r, r, PI, 3 * PI / 2);
  ctx.close_path();
}

export function fill_stroke(ctx, fill, stroke = BROWN, lw = 4) {
  ctx.set_source_rgb(...fill); ctx.fill_preserve();
  ctx.set_source_rgb(...stroke); ctx.set_line_width(lw); ctx.stroke();
}

export function heart(ctx, x, y, s, color, alpha = 1) {
  if (s <= 0.01 || alpha <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.move_to(0, 12);
  ctx.curve_to(-26, -6, -14, -30, 0, -14);
  ctx.curve_to(14, -30, 26, -6, 0, 12);
  ctx.restore();
  ctx.set_source_rgba(...color, alpha); ctx.fill();
}

export function sparkle(ctx, x, y, r, alpha, color = GOLD) {
  if (r <= 0) return;
  ctx.move_to(x, y - r);
  for (let i = 0; i < 4; i++) {
    const a = -PI / 2 + i * PI / 2;
    const a2 = a + PI / 4;
    ctx.line_to(x + Math.cos(a2) * r * 0.22, y + Math.sin(a2) * r * 0.22);
    const a3 = a + PI / 2;
    ctx.line_to(x + Math.cos(a3) * r, y + Math.sin(a3) * r);
  }
  ctx.close_path();
  ctx.set_source_rgba(...color, alpha); ctx.fill();
}

export function sparkles(ctx, t, pts, start = 0) {
  pts.forEach(([x, y, r], i) => {
    const p = prog(t, start + i * 0.15, 0.4);
    const tw = 0.6 + 0.4 * Math.sin(t * 4 + i * 1.7);
    sparkle(ctx, x, y, r * ease_back(p) * tw, 0.9 * p);
  });
}

// modulo comme en Python (toujours positif)
const mod = (a, b) => ((a % b) + b) % b;

export function eyes(ctx, x, y, gap, t, seed = 0, closed = false) {
  const blink = mod(t * 1.0 + seed, 3.3) < 0.12;
  ctx.set_source_rgb(...BROWN);
  for (const dx of [-gap, gap]) {
    if (closed || blink) {
      ctx.set_line_width(5); ctx.set_line_cap("round");
      ctx.arc(x + dx, y - 4, 13, 0.15 * PI, 0.85 * PI); ctx.stroke();
    } else {
      ellipse(ctx, x + dx, y, 9, 12); ctx.fill();
      ctx.set_source_rgb(1, 1, 1); ellipse(ctx, x + dx + 3, y - 4, 3, 3); ctx.fill();
      ctx.set_source_rgb(...BROWN);
    }
  }
}

export function cheeks(ctx, x, y, gap) {
  ctx.set_source_rgba(...BLUSH, 0.55);
  for (const dx of [-gap, gap]) { ellipse(ctx, x + dx, y, 16, 10); ctx.fill(); }
}

export function smile(ctx, x, y, w = 16, lw = 4) {
  ctx.set_source_rgb(...BROWN); ctx.set_line_width(lw); ctx.set_line_cap("round");
  ctx.arc(x, y - w * 0.6, w, 0.2 * PI, 0.8 * PI); ctx.stroke();
}

export function robe(ctx, x, y, top_w, bot_w, h, fill) {
  ctx.move_to(x - top_w / 2, y - h);
  ctx.line_to(x + top_w / 2, y - h);
  ctx.curve_to(x + top_w / 2 + 10, y - h * 0.4, x + bot_w / 2, y - 30, x + bot_w / 2, y - 8);
  ctx.curve_to(x + bot_w / 2, y + 4, x - bot_w / 2, y + 4, x - bot_w / 2, y - 8);
  ctx.curve_to(x - bot_w / 2, y - 30, x - top_w / 2 - 10, y - h * 0.4, x - top_w / 2, y - h);
  ctx.close_path();
  fill_stroke(ctx, fill);
}

export function arms(ctx, x, y, h, spread, fill, lift = 0) {
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(x + side * spread, y - h * 0.62);
    ctx.rotate(side * (0.35 + lift));
    ellipse(ctx, 0, 0, 22, 48);
    fill_stroke(ctx, fill);
    ctx.restore();
    ctx.set_source_rgb(...SKIN);
  }
}

export function shadow(ctx, x, y, rx) {
  ctx.set_source_rgba(...BROWN, 0.10); ellipse(ctx, x, y + 6, rx, 14); ctx.fill();
}

export function pop(ctx, t, start, x, y, fn) {
  const p = prog(t, start, 0.55);
  if (p <= 0) return;
  const sc = Math.max(0.01, ease_back(p));
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.translate(-x, -y);
  ctx.push_group(); fn(); ctx.pop_group_to_source();
  ctx.paint_with_alpha(clamp(p * 2)); ctx.restore();
}

// ---------- bulles ----------
export function bubble(ctx, t, start, text, cx, cy, tx, ty, { w = 430, size = 36, italic = false } = {}) {
  const p = prog(t, start, 0.45);
  if (p <= 0) return;
  const sc = Math.max(0.01, ease_back(p));
  font(ctx, SERIF, size, { italic });
  const lines = wrap(ctx, text, w - 60);
  const h = lines.length * size * 1.3 + 44;
  ctx.save(); ctx.translate(tx, ty); ctx.scale(sc, sc); ctx.translate(-tx, -ty);
  ctx.push_group();
  const x0 = cx - w / 2, y0 = cy - h / 2;
  const ang = Math.atan2(ty - cy, tx - cx);
  const px = -Math.sin(ang) * 22, py = Math.cos(ang) * 22;
  ctx.move_to(cx + px, cy + py); ctx.line_to(tx, ty); ctx.line_to(cx - px, cy - py); ctx.close_path();
  rrect(ctx, x0, y0, w, h, 32);
  ctx.set_source_rgb(1, 1, 1); ctx.fill();
  rrect(ctx, x0, y0, w, h, 32);
  ctx.set_source_rgb(...LINE); ctx.set_line_width(3); ctx.stroke();
  ctx.set_source_rgb(1, 1, 1);
  ctx.move_to(cx + px * 0.8, cy + py * 0.8); ctx.line_to(tx, ty); ctx.line_to(cx - px * 0.8, cy - py * 0.8); ctx.close_path();
  ctx.fill_preserve(); ctx.set_source_rgb(...LINE); ctx.stroke();
  rrect(ctx, x0 + 2, y0 + 2, w - 4, h - 4, 30); ctx.set_source_rgb(1, 1, 1); ctx.fill();
  let y = y0 + 22 + size * 0.95;
  ctx.set_source_rgb(...BROWN); font(ctx, SERIF, size, { italic });
  for (const line of lines) {
    const e = ctx.text_extents(line); ctx.show_text_at(line, cx - e.x_advance / 2, y); y += size * 1.3;
  }
  ctx.pop_group_to_source(); ctx.paint_with_alpha(clamp(p * 2)); ctx.restore();
}

export function big_symbol(ctx, t, start, ch, x, y, size, color = BROWN) {
  const p = prog(t, start, 0.5);
  if (p <= 0) return;
  const sc = Math.max(0.01, ease_back(p)) * (1 + 0.05 * Math.sin(t * 6));
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
  font(ctx, SERIF, size, { bold: true }); ctx.set_source_rgba(...color, p);
  const e = ctx.text_extents(ch); ctx.show_text_at(ch, -e.x_advance / 2, e.height / 2);
  ctx.restore();
}

// ---------- habillage ----------
export function chrome(ctx, label, t, ref = null) {
  ctext(ctx, "✝", W / 2, 250, SANS, 52, MUTED);
  fade_text(ctx, t, 0.1, label, W / 2, 322, SANS, 30, MUTED, { spacing: 3, rise: 10 });
  if (ref) fade_text(ctx, t, 0.6, ref, W / 2, 1545, SANS, 30, MUTED, { rise: 0 });
}

export function captions(ctx, t, start, fr, en, y = 1300) {
  fade_text(ctx, t, start, fr, W / 2, y, SERIF, 44, BROWN, { maxw: 860 });
  font(ctx, SERIF, 44); const n = wrap(ctx, fr, 860).length;
  fade_text(ctx, t, start + 0.3, en, W / 2, y + n * 57 + 22, SERIF, 34, MUTED, { italic: true, maxw: 860 });
}
