// Décors des Reels : interprète des décors décrits dans public/decors.json.
// Même interprète en Python (reel/decors.py) : garder les deux identiques, opération par opération.
// Un décor = une liste d'opérations ["nom", ...paramètres], en coordonnées du Reel (1080×1920),
// à l'intérieur de la fenêtre FEN. t = temps d'animation (s).
import { BROWN, GOLD, ellipse, rrect, sparkle } from "./dessin.js";

export const FEN = { x: 90, y: 640, w: 900, h: 590, r: 40 };
const PI = Math.PI;
const X0 = FEN.x, X1 = FEN.x + FEN.w, Y1 = FEN.y + FEN.h;

// Générateur pseudo-aléatoire reproductible (Park-Miller), identique en Python.
function alea(graine) {
  let s = graine % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

const rgb = (ctx, c, a = 1) => ctx.set_source_rgba(c[0], c[1], c[2], a);
const fonce = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const contour = (ctx, c, lw = 3) => { rgb(ctx, c); ctx.fill_preserve(); rgb(ctx, BROWN, 0.55); ctx.set_line_width(lw); ctx.stroke(); };

const OPS = {
  // ---------- ciel, astres ----------
  ciel(ctx, t, haut, bas) {
    ctx.set_source(ctx.linear_gradient(0, FEN.y, 0, Y1, [[0, ...haut, 1], [1, ...bas, 1]]));
    ctx.rectangle(X0, FEN.y, FEN.w, FEN.h); ctx.fill();
  },
  soleil(ctx, t, x, y, r, c) {
    ctx.set_source(ctx.radial_gradient(x, y, r * 0.5, x, y, r * 2.6, [[0, ...c, 0.45], [1, ...c, 0]]));
    ctx.arc(x, y, r * 2.6, 0, 2 * PI); ctx.fill();
    rgb(ctx, c); ctx.arc(x, y, r, 0, 2 * PI); ctx.fill();
  },
  lune(ctx, t, x, y, r, ciel) {
    ctx.set_source(ctx.radial_gradient(x, y, r, x, y, r * 2.4, [[0, 1, 0.97, 0.85, 0.30], [1, 1, 0.97, 0.85, 0]]));
    ctx.arc(x, y, r * 2.4, 0, 2 * PI); ctx.fill();
    rgb(ctx, [0.99, 0.96, 0.84]); ctx.arc(x, y, r, 0, 2 * PI); ctx.fill();
    rgb(ctx, ciel); ctx.arc(x + r * 0.45, y - r * 0.2, r * 0.85, 0, 2 * PI); ctx.fill();
  },
  etoiles(ctx, t, n, graine, y0, y1, taille) {
    const r = alea(graine);
    for (let i = 0; i < n; i++) {
      const x = X0 + 20 + r() * (FEN.w - 40), y = y0 + r() * (y1 - y0), s = taille * (0.5 + r());
      const a = 0.55 + 0.45 * Math.sin(t * 2.2 + i * 1.7);
      sparkle(ctx, x, y, s, a, [1, 0.97, 0.86]);
    }
  },
  etoileGuide(ctx, t, x, y, r) {
    ctx.set_source(ctx.radial_gradient(x, y, 4, x, y, r * 4, [[0, 1, 0.95, 0.75, 0.6], [1, 1, 0.95, 0.75, 0]]));
    ctx.arc(x, y, r * 4, 0, 2 * PI); ctx.fill();
    for (let k = 0; k < 8; k++) {
      const a = k * PI / 4 + t * 0.15, l = (k % 2 ? 1.6 : 3.2) * r;
      ctx.move_to(x, y); ctx.line_to(x + Math.cos(a) * l, y + Math.sin(a) * l);
    }
    rgb(ctx, [1, 0.94, 0.70], 0.7); ctx.set_line_width(3); ctx.stroke();
    sparkle(ctx, x, y, r * (1 + 0.08 * Math.sin(t * 3)), 1, [1, 0.96, 0.78]);
  },
  nuage(ctx, t, x, y, s, vitesse) {
    const L = FEN.w + 300;
    const xx = X0 - 150 + (((x - X0 + 150 + t * vitesse) % L) + L) % L;
    rgb(ctx, [1, 1, 1], 0.88);
    for (const [dx, dy, r] of [[-50, 8, 34], [0, -10, 46], [52, 6, 36], [20, 14, 30]]) { ctx.arc(xx + dx * s, y + dy * s, r * s, 0, 2 * PI); ctx.fill(); }
  },
  oiseaux(ctx, t, x, y, n) {
    rgb(ctx, BROWN, 0.55); ctx.set_line_width(3); ctx.set_line_cap("round");
    for (let i = 0; i < n; i++) {
      const xx = x + i * 38 + Math.sin(t * 0.6 + i) * 10 + t * 8 % 200, yy = y + (i % 2) * 18 + Math.sin(t * 1.3 + i) * 4;
      const b = 6 + 3 * Math.sin(t * 6 + i);
      ctx.move_to(xx - 12, yy - b); ctx.curve_to(xx - 6, yy - b, xx - 2, yy, xx, yy + 2);
      ctx.curve_to(xx + 2, yy, xx + 6, yy - b, xx + 12, yy - b); ctx.stroke();
    }
  },
  rayons(ctx, t, x, y, n, l, c) {
    for (let k = 0; k < n; k++) {
      const a = PI * (0.15 + 0.7 * k / (n - 1)) + 0.05 * Math.sin(t * 0.7 + k);
      ctx.move_to(x, y);
      ctx.line_to(x + Math.cos(a - 0.05) * l, y + Math.sin(a - 0.05) * l);
      ctx.line_to(x + Math.cos(a + 0.05) * l, y + Math.sin(a + 0.05) * l);
      ctx.close_path();
      rgb(ctx, c, 0.10 + 0.05 * Math.sin(t * 1.1 + k * 2)); ctx.fill();
    }
  },
  lumiere(ctx, t, x, y, r, c, a) {
    ctx.set_source(ctx.radial_gradient(x, y, 10, x, y, r, [[0, ...c, a], [1, ...c, 0]]));
    ctx.arc(x, y, r, 0, 2 * PI); ctx.fill();
  },
  poussiere(ctx, t, n, graine) {
    const r = alea(graine);
    for (let i = 0; i < n; i++) {
      const x = X0 + r() * FEN.w, y0 = FEN.y + r() * FEN.h, v = 6 + r() * 10;
      const y = FEN.y + ((((y0 - FEN.y - t * v) % FEN.h) + FEN.h) % FEN.h);
      rgb(ctx, [1, 0.93, 0.70], 0.35 + 0.3 * Math.sin(t * 2 + i));
      ctx.arc(x + Math.sin(t * 0.8 + i) * 6, y, 2 + r() * 2.5, 0, 2 * PI); ctx.fill();
    }
  },

  // ---------- terrain ----------
  collines(ctx, t, c, y, amp, periode, phase) {
    ctx.move_to(X0 - 10, Y1 + 10); ctx.line_to(X0 - 10, y + amp * Math.sin(phase));
    for (let x = X0; x <= X1 + 60; x += 60) {
      const a = y + amp * Math.sin(((x - 60 - X0) / periode) * 2 * PI + phase), b = y + amp * Math.sin(((x - X0) / periode) * 2 * PI + phase);
      ctx.curve_to(x - 40, a, x - 20, b, x, b);
    }
    ctx.line_to(X1 + 70, Y1 + 10); ctx.close_path();
    contour(ctx, c, 2);
  },
  dune(ctx, t, c, xc, y, l, h) {
    ctx.move_to(xc - l / 2, Y1 + 10); ctx.line_to(xc - l / 2, y + h);
    ctx.curve_to(xc - l / 4, y, xc + l / 4, y, xc + l / 2, y + h);
    ctx.line_to(xc + l / 2, Y1 + 10); ctx.close_path();
    contour(ctx, c, 2);
  },
  sol(ctx, t, c, y) {
    ctx.rectangle(X0, y, FEN.w, Y1 - y); rgb(ctx, c); ctx.fill();
    ctx.move_to(X0, y); ctx.line_to(X1, y); rgb(ctx, BROWN, 0.35); ctx.set_line_width(2); ctx.stroke();
  },
  herbe(ctx, t, c, y, n, graine) {
    const r = alea(graine);
    rgb(ctx, c); ctx.set_line_width(3); ctx.set_line_cap("round");
    for (let i = 0; i < n; i++) {
      const x = X0 + 10 + r() * (FEN.w - 20), yy = y + r() * (Y1 - y - 10), h = 8 + r() * 10, v = Math.sin(t * 1.5 + i) * 2;
      ctx.move_to(x - 5, yy); ctx.line_to(x - 7 + v, yy - h);
      ctx.move_to(x, yy); ctx.line_to(x + v, yy - h - 4);
      ctx.move_to(x + 5, yy); ctx.line_to(x + 7 + v, yy - h);
    }
    ctx.stroke();
  },
  fleurs(ctx, t, n, graine, y0, y1) {
    const r = alea(graine);
    const couleurs = [[0.96, 0.72, 0.76], [1, 1, 1], [0.98, 0.86, 0.48], [0.80, 0.70, 0.92]];
    for (let i = 0; i < n; i++) {
      const x = X0 + 15 + r() * (FEN.w - 30), y = y0 + r() * (y1 - y0), c = couleurs[Math.floor(r() * 4)];
      rgb(ctx, c);
      for (let k = 0; k < 5; k++) { const a = k * 2 * PI / 5; ctx.arc(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 4, 0, 2 * PI); ctx.fill(); }
      rgb(ctx, GOLD); ctx.arc(x, y, 3, 0, 2 * PI); ctx.fill();
    }
  },
  chemin(ctx, t, c, xb, lb, xh, yh) {
    ctx.move_to(xb - lb / 2, Y1 + 10);
    ctx.curve_to(xb - lb / 2, Y1 - 120, xh - 120, yh + 120, xh - 8, yh);
    ctx.line_to(xh + 8, yh);
    ctx.curve_to(xh + 60, yh + 120, xb + lb / 2, Y1 - 120, xb + lb / 2, Y1 + 10);
    ctx.close_path(); contour(ctx, c, 2);
  },
  rocher(ctx, t, x, y, l, h, c) {
    ctx.move_to(x - l / 2, y);
    ctx.curve_to(x - l / 2, y - h, x - l * 0.1, y - h * 1.1, x + l * 0.1, y - h);
    ctx.curve_to(x + l * 0.4, y - h * 0.95, x + l / 2, y - h * 0.5, x + l / 2, y);
    ctx.close_path(); contour(ctx, c, 3);
  },

  // ---------- eau ----------
  eau(ctx, t, y, haut, bas) {
    ctx.set_source(ctx.linear_gradient(0, y, 0, Y1, [[0, ...haut, 1], [1, ...bas, 1]]));
    ctx.rectangle(X0, y, FEN.w, Y1 - y); ctx.fill();
  },
  vagues(ctx, t, y0, y1, n, c) {
    rgb(ctx, c, 0.75); ctx.set_line_width(3); ctx.set_line_cap("round");
    for (let k = 0; k < n; k++) {
      const y = y0 + (y1 - y0) * k / Math.max(1, n - 1), pas = 90 + k * 14, dec = (t * (18 + k * 6) + k * 37) % pas;
      for (let x = X0 - pas + dec; x < X1; x += pas) {
        ctx.move_to(x, y); ctx.curve_to(x + 10, y - 7, x + 24, y - 7, x + 34, y);
      }
    }
    ctx.stroke();
  },
  barque(ctx, t, x, y, s) {
    const yy = y + Math.sin(t * 1.4) * 4 * s, a = Math.sin(t * 1.1) * 0.04;
    ctx.save(); ctx.translate(x, yy); ctx.rotate(a); ctx.scale(s, s);
    ctx.move_to(-70, -10); ctx.curve_to(-50, 26, 50, 26, 70, -10); ctx.close_path(); contour(ctx, [0.66, 0.48, 0.32], 3);
    ctx.move_to(0, -10); ctx.line_to(0, -110); rgb(ctx, BROWN); ctx.set_line_width(4); ctx.stroke();
    ctx.move_to(4, -104); ctx.curve_to(44, -84, 50, -40, 6, -18); ctx.close_path(); contour(ctx, [0.98, 0.95, 0.88], 3);
    ctx.restore();
  },
  roseaux(ctx, t, x, y, n, s) {
    for (let i = 0; i < n; i++) {
      const xx = x + i * 14 * s, h = (90 + (i * 37) % 50) * s, v = Math.sin(t * 1.2 + i) * 5 * s;
      ctx.move_to(xx, y); ctx.curve_to(xx, y - h * 0.5, xx + v, y - h * 0.8, xx + v, y - h);
      rgb(ctx, [0.46, 0.60, 0.40]); ctx.set_line_width(4 * s); ctx.stroke();
      if (i % 2 === 0) { rgb(ctx, [0.55, 0.38, 0.26]); ellipse(ctx, xx + v, y - h + 6 * s, 5 * s, 14 * s); ctx.fill(); }
    }
  },

  // ---------- végétation ----------
  palmier(ctx, t, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.move_to(-8, 0); ctx.curve_to(-6, -80, 4, -150, 14, -200); ctx.line_to(26, -198);
    ctx.curve_to(16, -150, 8, -80, 10, 0); ctx.close_path(); contour(ctx, [0.70, 0.52, 0.34], 3);
    const v = Math.sin(t * 1.3) * 0.05;
    for (const [a, l] of [[-2.6, 110], [-2.0, 120], [-1.2, 115], [-0.5, 105], [0.1, 95], [-3.1, 90]]) {
      ctx.save(); ctx.translate(20, -200); ctx.rotate(a + v);
      ctx.move_to(0, 0); ctx.curve_to(l * 0.3, -30, l * 0.7, -24, l, 10); ctx.curve_to(l * 0.6, -6, l * 0.3, -4, 0, 0);
      contour(ctx, [0.50, 0.68, 0.42], 2); ctx.restore();
    }
    ctx.restore();
  },
  olivier(ctx, t, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.move_to(-14, 0); ctx.curve_to(-20, -40, 4, -60, -6, -110); ctx.line_to(14, -110);
    ctx.curve_to(20, -70, -2, -40, 16, 0); ctx.close_path(); contour(ctx, [0.62, 0.50, 0.38], 3);
    const v = Math.sin(t * 0.9) * 2;
    for (const [dx, dy, rx, ry] of [[-50, -120, 60, 40], [40, -130, 62, 42], [-5, -165, 66, 44], [0, -112, 52, 30]]) {
      ellipse(ctx, dx + v, dy, rx, ry); contour(ctx, [0.62, 0.72, 0.56], 2);
    }
    rgb(ctx, [0.78, 0.84, 0.72], 0.8);
    for (const [dx, dy] of [[-60, -130], [30, -145], [-10, -175], [55, -118]]) { ellipse(ctx, dx + v, dy, 14, 6); ctx.fill(); }
    ctx.restore();
  },
  cypres(ctx, t, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.rectangle(-5, -20, 10, 20); rgb(ctx, [0.55, 0.40, 0.28]); ctx.fill();
    ctx.move_to(0, -170); ctx.curve_to(32, -120, 30, -40, 0, -16); ctx.curve_to(-30, -40, -32, -120, 0, -170);
    contour(ctx, [0.36, 0.52, 0.40], 2); ctx.restore();
  },
  mouton(ctx, t, x, y, s, sens) {
    const b = Math.abs(Math.sin(t * 1.6 + x)) * 2;
    ctx.save(); ctx.translate(x, y - b); ctx.scale(s * sens, s);
    rgb(ctx, BROWN); ctx.set_line_width(6); ctx.set_line_cap("round");
    for (const lx of [-22, -8, 10, 24]) { ctx.move_to(lx, -6); ctx.line_to(lx, 14); }
    ctx.stroke();
    for (const [dx, dy, r] of [[-26, -24, 18], [-8, -32, 20], [12, -30, 20], [28, -22, 16], [0, -16, 22], [-18, -14, 16], [18, -14, 16]]) {
      ctx.arc(dx, dy, r, 0, 2 * PI); contour(ctx, [0.99, 0.98, 0.95], 2.5);
    }
    ellipse(ctx, 42, -30, 13, 16); contour(ctx, [0.42, 0.32, 0.26], 2.5);
    rgb(ctx, [1, 1, 1]); ctx.arc(46, -33, 3, 0, 2 * PI); ctx.fill();
    ctx.restore();
  },

  // ---------- bâtiments ----------
  mur(ctx, t, c, y0, y1, joints) {
    ctx.rectangle(X0, y0, FEN.w, y1 - y0); rgb(ctx, c); ctx.fill();
    if (!joints) return;
    rgb(ctx, fonce(c, 0.88)); ctx.set_line_width(2);
    let rang = 0;
    for (let y = y0 + 44; y < y1; y += 44, rang++) {
      ctx.move_to(X0, y); ctx.line_to(X1, y);
      for (let x = X0 + (rang % 2 ? 40 : 0); x < X1; x += 80) { ctx.move_to(x, y - 44); ctx.line_to(x, y); }
    }
    ctx.stroke();
  },
  planches(ctx, t, c, y0, y1, n) {
    ctx.rectangle(X0, y0, FEN.w, y1 - y0); rgb(ctx, c); ctx.fill();
    rgb(ctx, fonce(c, 0.82)); ctx.set_line_width(3);
    for (let i = 1; i < n; i++) { const x = X0 + FEN.w * i / n; ctx.move_to(x, y0); ctx.line_to(x, y1); }
    ctx.stroke();
    rgb(ctx, fonce(c, 0.7));
    for (let i = 0; i < n; i++) { const x = X0 + FEN.w * (i + 0.5) / n; ctx.arc(x, y0 + 40, 3, 0, 2 * PI); ctx.fill(); ctx.arc(x, y1 - 40, 3, 0, 2 * PI); ctx.fill(); }
  },
  poutres(ctx, t, c) {
    rgb(ctx, c);
    ctx.move_to(X0, FEN.y + 90); ctx.line_to(540, FEN.y); ctx.line_to(X1, FEN.y + 90); ctx.line_to(X1, FEN.y + 120);
    ctx.line_to(540, FEN.y + 30); ctx.line_to(X0, FEN.y + 120); ctx.close_path(); contour(ctx, c, 3);
    ctx.rectangle(X0, FEN.y + 150, FEN.w, 26); contour(ctx, c, 3);
  },
  colonne(ctx, t, x, y0, y1, l, c) {
    ctx.rectangle(x - l / 2, y0 + 30, l, y1 - y0 - 60); contour(ctx, c, 3);
    rgb(ctx, fonce(c, 0.86)); ctx.set_line_width(2);
    for (let k = 1; k < 4; k++) { const xx = x - l / 2 + l * k / 4; ctx.move_to(xx, y0 + 34); ctx.line_to(xx, y1 - 34); }
    ctx.stroke();
    ctx.rectangle(x - l / 2 - 12, y0, l + 24, 30); contour(ctx, fonce(c, 0.95), 3);
    ctx.rectangle(x - l / 2 - 12, y1 - 30, l + 24, 30); contour(ctx, fonce(c, 0.95), 3);
  },
  marches(ctx, t, y, n, c) {
    for (let k = 0; k < n; k++) {
      const yy = y + k * 22, m = 30 - k * 10;
      ctx.rectangle(X0 + m, yy, FEN.w - 2 * m, 22); contour(ctx, fonce(c, 1 - k * 0.04), 2);
    }
  },
  porte(ctx, t, x, y, l, h, c) {
    ctx.move_to(x - l / 2, y); ctx.line_to(x - l / 2, y - h + l / 2);
    ctx.arc(x, y - h + l / 2, l / 2, PI, 2 * PI); ctx.line_to(x + l / 2, y); ctx.close_path();
    contour(ctx, c, 3);
    rgb(ctx, fonce(c, 0.8)); ctx.set_line_width(3);
    ctx.move_to(x, y); ctx.line_to(x, y - h + 10); ctx.stroke();
  },
  fenetre(ctx, t, x, y, l, h, ciel) {
    ctx.move_to(x - l / 2, y); ctx.line_to(x - l / 2, y - h + l / 2);
    ctx.arc(x, y - h + l / 2, l / 2, PI, 2 * PI); ctx.line_to(x + l / 2, y); ctx.close_path();
    contour(ctx, ciel, 6);
  },
  arche(ctx, t, x, y, l, h, c) {
    ctx.move_to(x - l / 2, y); ctx.line_to(x - l / 2, y - h + l / 2);
    ctx.arc(x, y - h + l / 2, l / 2, PI, 2 * PI); ctx.line_to(x + l / 2, y);
    rgb(ctx, c); ctx.set_line_width(22); ctx.stroke();
  },
  maison(ctx, t, x, y, l, h, c) {
    ctx.rectangle(x - l / 2, y - h, l, h); contour(ctx, c, 3);
    ctx.rectangle(x - l / 2 - 6, y - h - 10, l + 12, 12); contour(ctx, fonce(c, 0.9), 3);
    ctx.rectangle(x - l * 0.12, y - h * 0.45, l * 0.24, h * 0.45); contour(ctx, [0.55, 0.40, 0.28], 2);
    ctx.rectangle(x + l * 0.2, y - h * 0.8, l * 0.16, l * 0.16); contour(ctx, [0.42, 0.34, 0.30], 2);
  },
  tour(ctx, t, x, y, l, h, c) {
    ctx.rectangle(x - l / 2, y - h, l, h); contour(ctx, c, 3);
    for (let k = 0; k < 4; k++) { ctx.rectangle(x - l / 2 + k * l / 3.5, y - h - 18, l / 7, 18); contour(ctx, c, 2); }
    ctx.rectangle(x - 9, y - h * 0.75, 18, 34); contour(ctx, [0.42, 0.34, 0.30], 2);
  },
  remparts(ctx, t, y, h, c) {
    ctx.rectangle(X0, y - h, FEN.w, h); contour(ctx, c, 3);
    for (let x = X0; x < X1; x += 50) { ctx.rectangle(x, y - h - 20, 26, 20); contour(ctx, c, 2); }
  },
  rideau(ctx, t, sens, c) {
    const x0 = sens < 0 ? X0 : X1, l = 150 * -sens, v = Math.sin(t * 0.8) * 6;
    ctx.move_to(x0, FEN.y); ctx.line_to(x0 + l, FEN.y);
    ctx.curve_to(x0 + l * 0.6 + v, FEN.y + 250, x0 + l * 0.2, FEN.y + 380, x0 + l * 0.45, Y1);
    ctx.line_to(x0, Y1); ctx.close_path(); contour(ctx, c, 3);
    rgb(ctx, fonce(c, 0.82)); ctx.set_line_width(4);
    for (const k of [0.3, 0.6]) { ctx.move_to(x0 + l * k, FEN.y); ctx.curve_to(x0 + l * k * 0.8 + v, FEN.y + 250, x0 + l * k * 0.4, FEN.y + 400, x0 + l * k * 0.5, Y1); }
    ctx.stroke();
    rgb(ctx, GOLD); ctx.rectangle(x0 + l * 0.05, FEN.y + 300, l * 0.6, 14); ctx.fill();
  },
  etagere(ctx, t, x, y, l) { ctx.rectangle(x - l / 2, y, l, 14); contour(ctx, [0.62, 0.46, 0.32], 2); },
  jarre(ctx, t, x, y, s, c) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.move_to(-12, -70); ctx.line_to(12, -70); ctx.curve_to(12, -56, 34, -50, 34, -26);
    ctx.curve_to(34, -6, 20, 0, 0, 0); ctx.curve_to(-20, 0, -34, -6, -34, -26); ctx.curve_to(-34, -50, -12, -56, -12, -70);
    ctx.close_path(); contour(ctx, c, 3);
    rgb(ctx, fonce(c, 0.85)); ctx.set_line_width(3); ctx.move_to(-28, -34); ctx.curve_to(-10, -28, 10, -28, 28, -34); ctx.stroke();
    ctx.restore();
  },
  lanterne(ctx, t, x, y, s) {
    const f = 0.85 + 0.15 * Math.sin(t * 7) * Math.sin(t * 3.1);
    ctx.set_source(ctx.radial_gradient(x, y + 30 * s, 5, x, y + 30 * s, 150 * s, [[0, 1, 0.86, 0.55, 0.55 * f], [1, 1, 0.86, 0.55, 0]]));
    ctx.arc(x, y + 30 * s, 150 * s, 0, 2 * PI); ctx.fill();
    ctx.move_to(x, FEN.y); ctx.line_to(x, y); rgb(ctx, BROWN, 0.7); ctx.set_line_width(2); ctx.stroke();
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.rectangle(-16, 6, 32, 46); contour(ctx, [1, 0.90, 0.62], 3);
    ctx.move_to(-22, 8); ctx.line_to(0, -8); ctx.line_to(22, 8); ctx.close_path(); contour(ctx, [0.55, 0.42, 0.30], 3);
    rgb(ctx, [1, 0.72, 0.30]); ellipse(ctx, 0, 34, 6 * f, 12 * f); ctx.fill();
    ctx.restore();
  },
  foin(ctx, t, x, y, l, h) {
    rrect(ctx, x - l / 2, y - h, l, h, 16); contour(ctx, [0.93, 0.82, 0.50], 3);
    rgb(ctx, [0.80, 0.66, 0.36]); ctx.set_line_width(2);
    for (let k = 1; k < 5; k++) { ctx.move_to(x - l / 2 + 10, y - h + h * k / 5); ctx.line_to(x + l / 2 - 10, y - h + h * k / 5 + 4); }
    ctx.stroke();
  },
  mangeoire(ctx, t, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.move_to(-60, -60); ctx.line_to(60, -60); ctx.line_to(44, -10); ctx.line_to(-44, -10); ctx.close_path(); contour(ctx, [0.66, 0.48, 0.32], 3);
    for (const sx of [-1, 1]) { ctx.move_to(sx * 36, -10); ctx.line_to(sx * 50, 0); rgb(ctx, BROWN); ctx.set_line_width(6); ctx.stroke(); }
    rgb(ctx, [0.96, 0.84, 0.48]); ctx.set_line_width(3); ctx.set_line_cap("round");
    for (let k = 0; k < 9; k++) { const xx = -50 + k * 12; ctx.move_to(xx, -58); ctx.line_to(xx + (k % 2 ? 8 : -8), -76); }
    ctx.stroke();
    ctx.restore();
  },
  puits(ctx, t, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.rectangle(-52, -70, 104, 70); contour(ctx, [0.84, 0.78, 0.68], 3);
    rgb(ctx, [0.74, 0.68, 0.58]); ctx.set_line_width(2);
    for (const yy of [-48, -24]) { ctx.move_to(-52, yy); ctx.line_to(52, yy); }
    ctx.stroke();
    for (const sx of [-1, 1]) { ctx.rectangle(sx * 46 - 5, -170, 10, 100); contour(ctx, [0.62, 0.46, 0.32], 2); }
    ctx.move_to(-66, -168); ctx.line_to(0, -205); ctx.line_to(66, -168); ctx.close_path(); contour(ctx, [0.70, 0.40, 0.32], 3);
    const b = Math.sin(t * 1.2) * 4;
    ctx.move_to(0, -170); ctx.line_to(0, -120 + b); rgb(ctx, BROWN); ctx.set_line_width(2); ctx.stroke();
    ctx.rectangle(-13, -120 + b, 26, 22); contour(ctx, [0.66, 0.48, 0.32], 2);
    ctx.restore();
  },
  croix(ctx, t, x, y, s, c) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.rectangle(-7, -160, 14, 160); ctx.rectangle(-46, -128, 92, 13); rgb(ctx, c); ctx.fill();
    ctx.restore();
  },
  tombeau(ctx, t, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.move_to(-190, 0); ctx.curve_to(-200, -190, 170, -230, 200, 0); ctx.close_path(); contour(ctx, [0.80, 0.74, 0.64], 3);
    ctx.move_to(-62, 0); ctx.line_to(-62, -86); ctx.arc(0, -86, 62, PI, 2 * PI); ctx.line_to(62, 0); ctx.close_path();
    ctx.set_source(ctx.radial_gradient(0, -40, 10, 0, -40, 110, [[0, 1, 0.96, 0.82, 1], [1, 0.36, 0.30, 0.26, 1]])); ctx.fill();
    ctx.arc(150, -66, 66, 0, 2 * PI); contour(ctx, [0.72, 0.66, 0.56], 3);
    rgb(ctx, [0.62, 0.56, 0.48]); ctx.set_line_width(3); ctx.arc(150, -66, 40, 0.3, 2.2); ctx.stroke();
    ctx.restore();
  },
  papillon(ctx, t, x, y, s, c) {
    const xx = x + Math.sin(t * 0.7) * 60, yy = y + Math.sin(t * 1.3) * 25, b = 0.6 + 0.4 * Math.abs(Math.sin(t * 9));
    ctx.save(); ctx.translate(xx, yy); ctx.scale(s, s);
    for (const sx of [-1, 1]) { ellipse(ctx, sx * 12 * b, -6, 12 * b, 14); contour(ctx, c, 2); ellipse(ctx, sx * 9 * b, 10, 8 * b, 9); contour(ctx, c, 2); }
    rgb(ctx, BROWN); ellipse(ctx, 0, 0, 3, 14); ctx.fill();
    ctx.restore();
  },
};

function executer(ctx, liste, t, rect) {
  // le décor remplit toujours la fenêtre : agrandi si elle est plus haute que lui (centré, côtés coupés)
  const k = Math.max(rect.w / FEN.w, rect.h / FEN.h);
  ctx.save();
  rrect(ctx, rect.x, rect.y, rect.w, rect.h, rect.r ?? FEN.r); ctx.clip();
  // aligné par le bas : le sol et les personnages restent en place, le haut du ciel est coupé si la fenêtre est plus basse
  ctx.translate(rect.x + (rect.w - FEN.w * k) / 2 - FEN.x * k, rect.y + rect.h - (FEN.y + FEN.h) * k); ctx.scale(k, k);
  for (const [op, ...args] of liste) {
    if (!OPS[op]) continue;
    OPS[op](ctx, t, ...args);
  }
  ctx.restore();
}

// Premier plan du décor (« devant » : moutons, plantes…), dessiné APRÈS les personnages.
export function dessinerDevant(ctx, decors, id, t, rect = FEN) {
  const d = decors && decors[id];
  if (d && d.devant && d.devant.length) executer(ctx, d.devant, t, rect);
}

// Dessine le décor `id` (arrière-plan) dans le rectangle `rect` (par défaut la fenêtre du Reel).
export function dessinerDecor(ctx, decors, id, t, rect = FEN) {
  const d = decors && decors[id];
  if (!d) return false;
  executer(ctx, d.ops, t, rect);
  rrect(ctx, rect.x, rect.y, rect.w, rect.h, rect.r ?? FEN.r);
  ctx.set_source_rgba(0.84, 0.80, 0.75, 1); ctx.set_line_width(3); ctx.stroke();
  return true;
}

// LIEU du bloc → identifiant de décor : l'identifiant exact, sinon un synonyme (« crèche », « Golgotha »…).
// Même règle en Python (reel/decors.py : trouver).
const norm = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export function trouverDecor(decors, lieu) {
  const l = norm(lieu);
  if (!l || !decors) return null;
  if (decors[l.replace(/ /g, "")]) return l.replace(/ /g, "");
  const mots = l.split(" ");
  for (const m of mots) for (const [id, d] of Object.entries(decors)) if ((d.alias || []).includes(m)) return id;
  return null;
}

// Les décors sont chargés une fois (public/decors.json).
let charge = null;
export function chargerDecors() {
  if (charge) return charge;
  charge = (async () => {
    for (const u of ["decors.json", "../decors.json", "../public/decors.json", "/public/decors.json"]) {
      try { const r = await fetch(u); if (r.ok) return await r.json(); } catch {}
    }
    return {};
  })();
  return charge;
}
