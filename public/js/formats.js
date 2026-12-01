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
  return { persos: avec.persos, decor };
}

function couverture(etude, specs, options, H, y) {
  const cv = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = new Cairo(cv);
  ctx.set_source_rgb(...BG); ctx.paint();
  rrect(ctx, 55, 55, W - 110, H - 110, 10);
  ctx.set_source_rgb(...LINE); ctx.set_line_width(2.5); ctx.stroke();
  const s0 = etude.slides[0];
  ctext(ctx, "✝", W / 2, y.croix, SANS, 44, MUTED);
  ctext(ctx, typoFr(s0.etiquette || `ÉTUDE BIBLIQUE · ${etude.livre}`).toUpperCase(), W / 2, y.croix + 62, SANS, 24, MUTED, { spacing: 2 });
  const fin = titre(ctx, typoFr(s0.titre), y.titre, [76, 70, 64, 58, 52]);
  const c = couleurSerie(etude.serie);
  ctx.set_source_rgb(...c); rrect(ctx, W / 2 - 60, fin + 38, 120, 6, 3); ctx.fill();
  const { persos: ps, decor } = sceneCouverture(etude, options);
  // fenêtre aux proportions exactes du décor (900×590) : rien n'est rogné, les moutons restent entiers
  const fen = { x: 95, y: fin + 80, w: W - 190, h: Math.round((W - 190) * 590 / 900), r: 34 };
  y = { ...y, basFenetre: fen.y + fen.h };
  if (decor) dessinerDecor(ctx, options.decors, decor, 1.2, fen);
  else lueur(ctx, fen.y + fen.h * 0.6, 420, 0.4);
  persos(ctx, ps.map((p) => ({ ...p, humeur: p.humeur === "doute" ? "neutre" : p.humeur })), specs, fen.y + fen.h - 30, ps.length >= 3 ? 0.95 : 1.0);
  if (decor) dessinerDevant(ctx, options.decors, decor, 1.2, fen);
  const bas = y.basFenetre;
  if (etude.serie) ctext(ctx, typoFr(etude.serie), W / 2, bas + 62, SERIF, 34, c.map((v) => v * 0.8), { italic: true, maxw: 860 });
  ctext(ctx, y.invite, W / 2, bas + (etude.serie ? 112 : 70), SANS, 26, MUTED);
  if (options.arobase) ctext(ctx, "@" + options.arobase.replace(/^@+/, ""), W / 2, H - 82, SANS, 22, MUTED);
  return cv;
}

// Première image du carrousel (1080×1350) : c'est elle qui apparaît dans la grille du profil.
export function couvertureCarrousel(etude, specs, options = {}) {
  return couverture(etude, specs, options, 1350, { croix: 140, titre: 318, invite: "Glisse pour lire l’étude" });
}

// Couverture du Reel (1080×1920) : tout l'important dans la zone 3:4 centrale (y 240 à 1680) que montre la grille.
export function couvertureReel(etude, specs, options = {}) {
  return couverture(etude, specs, options, 1920, { croix: 445, titre: 623, invite: "Regarde l’étude en vidéo" });
}
