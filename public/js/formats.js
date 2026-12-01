// Autres publications tirées de la même étude (1080×1920, charte du Reel) :
// Story couverture, Story sondage, fond d'écran du verset.
import { Cairo } from "./reel/cairo.js";
import {
  W, H, BG, BROWN, MUTED, LINE, SERIF, SANS, ctext, font, rrect, sparkles, wrap,
} from "./reel/dessin.js";
import { dessiner as dessinerPerso } from "./reel/personnages.js";
import { couperTitre, typoFr, typoRef } from "./reel/scenes.js";
import { dessinerDecor, dessinerDevant, trouverDecor } from "./reel/decors.js";

function fond(ctx, cadre = true) {
  ctx.set_source_rgb(...BG); ctx.paint();
  if (cadre) {
    rrect(ctx, 50, 50, W - 100, H - 100, 14);
    ctx.set_source_rgb(...LINE); ctx.set_line_width(3); ctx.stroke();
  }
}

function lueur(ctx, cy, r = 560, a = 0.5) {
  ctx.set_source(ctx.radial_gradient(W / 2, cy, 40, W / 2, cy, r, [[0, 1, 0.92, 0.70, a], [1, 1, 0.92, 0.70, 0]]));
  ctx.paint();
}

// Titre en gras, taille réduite jusqu'à tenir sur 2 lignes (3 au maximum) ; renvoie y après le titre.
function titre(ctx, texte, y, tailles = [82, 76, 70, 64, 58]) {
  let lignes, size;
  // on réduit jusqu'à ce que le titre tienne sur 2 lignes, coupées entre deux phrases s'il y en a deux
  const deuxPhrases = /[.…!?]\s+\S/.test(texte);
  for (size of tailles) {
    lignes = couperTitre(ctx, texte, size, 940);
    if (lignes.length <= 2 && (!deuxPhrases || /[.…!?]$/.test(lignes[0]))) break;
  }
  lignes.slice(0, 3).forEach((l, i) => ctext(ctx, l, W / 2, y + i * size * 1.28, SERIF, size, BROWN, { bold: true, maxw: 1000 }));
  return y + (Math.min(lignes.length, 3) - 1) * size * 1.28;
}

function persos(ctx, liste, specs, y, ech) {
  const ok = liste.filter((p) => specs[p.id]).slice(0, 3);
  const pos = ok.length === 1 ? [540] : ok.length === 2 ? [320, 760] : [250, 540, 830];
  ok.forEach((p, i) => {
    const sp = specs[p.id];
    const yy = sp.mouvement.type === "flotte" ? y - 60 : y;
    dessinerPerso(ctx, sp, pos[i], yy, ech * (ok.length === 3 ? 0.85 : 1), 1.2, p.humeur || "neutre");
  });
}

function arobase(ctx, a, y) {
  if (!a) return;
  ctext(ctx, "@" + a.replace(/^@+/, ""), W / 2, y, SANS, 30, MUTED);
}

const phrases = (t) => t.split(/(?<=[.!?…])\s+/).map((p) => p.trim()).filter(Boolean);

// ---------- Story couverture : annonce l'étude (haut et bas laissés libres pour Instagram) ----------
export function storyCouverture(etude, specs, options = {}) {
  const cv = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = new Cairo(cv);
  const s = etude.slides[0];
  fond(ctx);
  const decor = trouverDecor(options.decors, s.lieu);
  if (!decor) lueur(ctx, 1150, 520, 0.35);
  ctext(ctx, "✝", W / 2, 330, SANS, 52, MUTED);
  ctext(ctx, "NOUVELLE ÉTUDE", W / 2, 400, SANS, 30, MUTED, { spacing: 3 });
  const fin = titre(ctx, typoFr(s.titre), 540);
  const fen = { x: 90, y: fin + 60, w: 900, h: 1290 - (fin + 60) };
  if (decor) dessinerDecor(ctx, options.decors, decor, 1.2, fen);
  persos(ctx, s.persos, specs, decor ? 1200 : Math.max(1220, fin + 560), 1.0);
  if (decor) dessinerDevant(ctx, options.decors, decor, 1.2, fen);
  const fr = phrases(typoFr(s.fr));
  const court = fr.length ? fr.reduce((a, b) => (b.length < a.length ? b : a)) : "";
  if (court) ctext(ctx, court, W / 2, 1380, SERIF, 40, BROWN, { maxw: 880 });
  if (s.ref) ctext(ctx, typoRef(s.ref), W / 2, 1520, SANS, 30, MUTED);
  ctext(ctx, "Nouveau carrousel sur mon profil  ↓", W / 2, 1600, SANS, 32, BROWN);
  arobase(ctx, options.arobase, 1660);
  return cv;
}

// La question de l'étude : dernière phrase interrogative de la dernière slide (voix puis texte), sinon de la légende.
export function questionEtude(etude) {
  const fin = etude.slides[etude.slides.length - 1];
  for (const t of [fin.voix, fin.fr, etude.legende]) {
    // découpe aux fins de phrase (. ! ?) mais pas aux points de suspension : « Et toi… tu… ? » reste entier
    const q = (t || "").split(/(?<=[.!?])\s+/).map((p) => p.trim()).filter((p) => p.endsWith("?"));
    if (q.length) { const x = typoFr(q[q.length - 1]); return x[0].toUpperCase() + x.slice(1); }
  }
  return "Et toi, qu’est-ce que ce passage change pour toi ?";
}

// ---------- Story sondage : la question + un emplacement pour le sticker « Sondage » ----------
export function storySondage(etude, specs, options = {}) {
  const cv = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = new Cairo(cv);
  fond(ctx);
  ctext(ctx, "✝", W / 2, 330, SANS, 52, MUTED);
  ctext(ctx, "TON AVIS", W / 2, 400, SANS, 30, MUTED, { spacing: 3 });
  const q = questionEtude(etude);
  let size = 64;
  for (const s of [64, 58, 52, 46]) { font(ctx, SERIF, s, { bold: true }); size = s; if (wrap(ctx, q, 900).length <= 4) break; }
  ctext(ctx, q, W / 2, 520, SERIF, size, BROWN, { bold: true, maxw: 900 });
  // les personnages cités dans la question, sinon ceux de la dernière slide
  const tous = etude.slides.flatMap((s) => s.persos);
  const cites = [...new Map(tous.filter((p) => specs[p.id] && q.toLowerCase().includes((specs[p.id].nom || p.id).toLowerCase())).map((p) => [p.id, p])).values()];
  const liste = cites.length ? cites : etude.slides[etude.slides.length - 1].persos;
  persos(ctx, liste.map((p) => ({ ...p, humeur: "neutre" })), specs, 1120, 0.9);
  // emplacement du sticker
  ctx.save();
  ctx.c.setLineDash([14, 12]);
  rrect(ctx, 170, 1210, W - 340, 260, 40);
  ctx.set_source_rgb(...LINE); ctx.set_line_width(4); ctx.stroke();
  ctx.restore();
  ctext(ctx, "Place ici le sticker « Sondage »", W / 2, 1352, SANS, 30, MUTED);
  arobase(ctx, options.arobase, 1620);
  return cv;
}

// ---------- Fond d'écran : le verset, sous l'horloge de l'écran verrouillé ----------
export function fondEcran(etude, specs, options = {}) {
  const cv = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = new Cairo(cv);
  const s = etude.slides[etude.slides.length - 1];
  fond(ctx, false);
  lueur(ctx, 1080, 620, 0.55);
  ctext(ctx, "✝", W / 2, 820, SANS, 52, MUTED);
  const fin = titre(ctx, typoFr(s.titre), 960, [80, 72, 64, 58]);
  if (s.ref) ctext(ctx, typoRef(s.ref), W / 2, fin + 100, SANS, 34, MUTED);
  sparkles(ctx, 5, [[190, 900, 22], [900, 880, 26], [140, 1180, 16], [950, 1210, 18], [540, 1420, 20]], 0);
  arobase(ctx, options.arobase, 1600);
  return cv;
}

// ---------- couvertures illustrées (carrousel 4:5 et Reel 9:16) ----------
// Même gabarit pour toutes les études (cadre, croix, titre au même endroit) : la grille du profil reste
// harmonieuse ; la variété vient de l'illustration. Une couleur par série (petit trait sous le titre).
const COULEURS_SERIE = [
  [0.85, 0.68, 0.33], // or
  [0.56, 0.65, 0.48], // olivier
  [0.48, 0.61, 0.76], // ciel
  [0.84, 0.60, 0.60], // rose poudré
  [0.61, 0.55, 0.75], // lavande
  [0.72, 0.51, 0.35], // terre
];
export function couleurSerie(serie) {
  const s = (serie || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  if (!s) return COULEURS_SERIE[0];
  const n = [...s].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 1000003, 7);
  return COULEURS_SERIE[n % COULEURS_SERIE.length];
}

// La scène illustrée : la première slide qui a des personnages (sinon la couverture), avec son décor
// (sinon le premier décor du bloc).
function sceneCouverture(etude, options) {
  const avec = etude.slides.find((s) => s.persos.length) || etude.slides[0];
  let decor = trouverDecor(options.decors, avec.lieu);
  if (!decor) for (const s of etude.slides) { decor = trouverDecor(options.decors, s.lieu); if (decor) break; }
  // aucune étude sans décor dans la grille : le ciel de gloire, doux et neutre, par défaut
  if (!decor && options.decors && options.decors.ciel) decor = "ciel";
  return { persos: avec.persos, decor };
}

// Titre en serif fin, coupé en lignes équilibrées (de préférence entre deux phrases), taille réduite si besoin.
function titreFin(ctx, texte, maxw, tailles) {
  for (const size of tailles) {
    font(ctx, SERIF, size);
    const w = (t) => ctx.text_extents(t).x_advance;
    if (w(texte) <= maxw) return { lignes: [texte], size };
    const mots = texte.split(" ");
    let best = null;
    for (let i = 1; i < mots.length; i++) {
      const a = mots.slice(0, i).join(" "), b = mots.slice(i).join(" ");
      if (w(a) > maxw || w(b) > maxw) continue;
      const e = Math.abs(w(a) - w(b)) - (/[.!?…]$/.test(a) ? 400 : /[,;:]$/.test(a) ? 200 : 0);
      if (!best || e < best[0]) best = [e, [a, b]];
    }
    if (best) return { lignes: best[1], size };
  }
  const size = tailles[tailles.length - 1];
  font(ctx, SERIF, size);
  return { lignes: wrap(ctx, texte, maxw).slice(0, 3), size };
}

// L'arche : la scène de l'étude dans une fenêtre en arc (comme un vitrail), décor voilé de lumière douce,
// personnages en miniature ; dessous, la référence, le titre en serif fin et la couleur de la série.
function arche(ctx, etude, specs, options, a) {
  const { x0, x1, y0, y1 } = a, r = (x1 - x0) / 2;
  const chemin = () => {
    ctx.move_to(x0, y1); ctx.line_to(x0, y0 + r);
    ctx.arc((x0 + x1) / 2, y0 + r, r, Math.PI, 2 * Math.PI);
    ctx.line_to(x1, y1); ctx.close_path();
  };
  const { persos: ps, decor } = sceneCouverture(etude, options);
  const rect = { x: x0, y: y0, w: x1 - x0, h: y1 - y0, r: 0 };
  ctx.save(); chemin(); ctx.clip();
  if (decor) {
    dessinerDecor(ctx, options.decors, decor, 1.2, rect);
    ctx.set_source_rgba(...BG, 0.28); ctx.paint();               // voile de lumière douce (pas sur les personnages)
  } else {
    ctx.set_source_rgb(...BG); ctx.paint();
    lueur(ctx, y1 - (y1 - y0) * 0.35, (x1 - x0) * 0.7, 0.45);
  }
  const liste = ps.filter((p) => specs[p.id]).slice(0, 3);
  const n = liste.length, cx = (x0 + x1) / 2, w = x1 - x0;
  const ech = (n >= 3 ? 0.5 : 0.62) * w / 580;
  const pos = n === 1 ? [cx] : n === 2 ? [cx - w * 0.2, cx + w * 0.2] : [cx - w * 0.29, cx, cx + w * 0.29];
  liste.forEach((p, i) => {
    const sp = specs[p.id];
    const sol = y1 - 18 * w / 580 - (n === 3 && i === 1 ? 26 * w / 580 : 0);
    const y = sp.mouvement.type === "flotte" ? sol - 40 * ech : sol;
    dessinerPerso(ctx, sp, pos[i], y, ech, 1.2, p.humeur === "doute" ? "neutre" : p.humeur || "neutre");
  });
  if (decor) {
    dessinerDevant(ctx, options.decors, decor, 1.2, rect);
  }
  ctx.restore();
  chemin(); ctx.set_source_rgb(...LINE); ctx.set_line_width(2); ctx.stroke();
}

function couverture(etude, specs, options, H, g) {
  const cv = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = new Cairo(cv);
  ctx.set_source_rgb(...BG); ctx.paint();
  rrect(ctx, 55, 55, W - 110, H - 110, 6);
  ctx.set_source_rgb(...LINE); ctx.set_line_width(1.5); ctx.stroke();
  arche(ctx, etude, specs, options, g.arche);
  const ref = (etude.livre || etude.slides[0].ref || "").toUpperCase();
  let y = g.arche.y1 + 85;
  if (ref) { ctext(ctx, typoFr(ref), W / 2, y, SANS, 20, MUTED, { spacing: 5 }); y += 85; } else y += 40;
  const { lignes, size } = titreFin(ctx, typoFr(etude.slides[0].titre), 780, [58, 54, 50, 46]);
  const inter = Math.round(size * 1.21);
  lignes.forEach((l, i) => ctext(ctx, l, W / 2, y + i * inter, SERIF, size, BROWN));
  y += (lignes.length - 1) * inter;
  const c = couleurSerie(etude.serie);
  ctx.set_source_rgb(...c); ctx.rectangle(W / 2 - 30, y + 46, 60, 2); ctx.fill();
  if (etude.serie) ctext(ctx, typoFr(etude.serie), W / 2, y + 98, SERIF, 26, MUTED, { italic: true, maxw: 800 });
  return cv;
}

// Première image du carrousel (1080×1350) : c'est elle qui apparaît dans la grille du profil.
export function couvertureCarrousel(etude, specs, options = {}) {
  return couverture(etude, specs, options, 1350, { arche: { x0: 250, x1: 830, y0: 170, y1: 860 } });
}

// Couverture du Reel (1080×1920) : tout l'important dans la zone 3:4 centrale (y 240 à 1680) que montre la grille.
export function couvertureReel(etude, specs, options = {}) {
  return couverture(etude, specs, options, 1920, { arche: { x0: 230, x1: 850, y0: 330, y1: 1160 } });
}
