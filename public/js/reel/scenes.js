// Composition des scènes du Reel à partir du bloc — transcription de reel/reel.py (garder identiques).
import {
  BG, BROWN, HEART, LINE, SANS, SERIF, W, H, big_symbol, bubble, captions, chrome, clamp, ctext,
  ease_back, ease_out, fade_text, font, heart, nb_lignes, pop, prog, rrect, sparkles, wrap,
} from "./dessin.js";
import { dessiner as dessinerPerso } from "./personnages.js";

export const SLOW = 0.72;        // l'animation avance à 72 % du temps réel
export const FONDU = 0.45;       // fondu entre scènes (s)
export const MARGE_VOIX = 1.0;   // durée de scène = voix + ~1 s (dont 0,4 s avant la voix)
export const DEBUT_VOIX = 0.4;   // la voix commence 0,4 s après le début de la scène
export const MINIMUM = 7.0;      // durée minimale d'une scène
export const BONUS_FINAL = 1.5;  // la dernière scène dure un peu plus (bouton « Enregistre »)

// ---------- typographie ----------
export const typoFr = (s) => s.replace(/'/g, "’").replace(/\.\.\./g, "…")
  .replace(/ +([:;!?»])/g, " $1").replace(/« +/g, "« ");
export const typoEn = (s) => s.replace(/'/g, "’").replace(/\.\.\./g, "…").replace(/"([^"]*)"/g, "“$1”");
export const typoRef = (s) => s.replace(/(\d)\s*-\s*(\d)/g, "$1–$2").replace(/'/g, "’");

function phrases(t) {
  return t.split(/(?<=[.!?…])\s+(?=[A-ZÀ-ÖØ-Þ«“"])/).map((p) => p.trim()).filter(Boolean);
}

const CHARNIERES = new Set(["et", "ou", "mais", "qui", "que", "qu’il", "qu’elle", "à", "au", "aux", "de", "du", "des", "pour",
  "dans", "avec", "sans", "sur", "par", "en", "ni", "car", "comme", "quand", "si", "parce", "lorsque", "où"]);

function couperTitre(ctx, texte, size, maxw) {
  font(ctx, SERIF, size, { bold: true });
  const w = (s) => ctx.text_extents(s).x_advance;
  const mots = texte.split(" ");
  if (w(texte) <= maxw && !/[.…!?]\s+\S/.test(texte)) return [texte];
  let best = null;
  for (let i = 1; i < mots.length; i++) {
    const a = mots.slice(0, i).join(" "), b = mots.slice(i).join(" ");
    if (w(a) > maxw || w(b) > maxw) continue;
    let score = Math.abs(w(a) - w(b));
    if (/[.…!?]$/.test(a)) score -= 2000;
    else if (/[,;:]$/.test(a)) score -= 1000;
    else if (CHARNIERES.has(mots[i].toLowerCase())) score -= 500;
    if (!best || score < best[0]) best = [score, [a, b]];
  }
  return best ? best[1] : wrap(ctx, texte, maxw);
}

function teteHaut(spec, y, s) {
  const t = spec.tete;
  return y - (Math.abs(t.y) + t.ry) * s * (spec.echelle ?? 1.0);
}

export class Scene {
  constructor(slide, specs, final, duree, mesure, avertir = () => {}) {
    this.slide = slide; this.final = final; this.duree = duree;
    this.label = typoFr(slide.etiquette || "").toUpperCase();
    this.ref = typoRef(slide.ref || "");
    const voix = slide.voix || "";
    let persos = slide.persos.filter((p) => specs[p.id]).map((p) => [p, specs[p.id]]);
    if (persos.length > 3) {
      avertir(`« ${slide.etiquette} » : 3 personnages maximum par scène, ${persos.slice(3).map(([p]) => p.nom || p.id).join(", ")} ignoré(s).`);
      persos = persos.slice(0, 3);
    }
    this.persos = persos;

    // bulles : citations « … » de la voix, dites par le personnage qui réagit
    const citations = persos.length ? [...voix.matchAll(/«\s*(.+?)\s*»/g)].map((m) => m[1]) : [];
    let orateur = persos.findIndex(([p]) => p.humeur !== "neutre");
    if (orateur < 0) orateur = Math.max(0, persos.findIndex(([, sp]) => sp.mouvement.type !== "flotte"));
    this.bulles = citations.slice(0, 2).map((c, k) => [`« ${typoFr(c)} »`, orateur, 1.3 + 1.9 * k]);

    this.titre = []; this.tailleTitre = 82;
    if (!this.bulles.length) {
      let lignes, size;
      for (size of [82, 76, 70, 64, 58, 52]) {
        lignes = couperTitre(mesure, typoFr(slide.titre), size, 960);
        if (lignes.length <= 2) break;
      }
      this.titre = lignes.slice(0, 3); this.tailleTitre = size;
    }

    const n = persos.length;
    let pos, ech;
    if (n === 1) { pos = [[540, 1200]]; ech = 1.05; }
    else if (n === 2) { pos = [[300, 1200], [780, 1200]]; ech = this.bulles.length ? 1.05 : 1.0; }
    else { pos = [[250, 1200], [540, 1110], [830, 1200]]; ech = 0.82; }
    const t0 = this.titre.length ? 0.9 : 0.2;
    this.places = persos.map(([, sp], i) => {
      let [x, y] = pos[i];
      if (sp.mouvement.type === "flotte" && n <= 2) y -= 50;
      return [x, y, ech, t0 + 0.4 * i];
    });

    // sous-titres : la phrase FR la plus courte et sa traduction (2 lignes max chacune)
    const fr = phrases(typoFr(slide.fr)), en = phrases(typoEn(slide.en));
    this.sousTitres = ["", ""];
    if (fr.length && fr.length === en.length) {
      let k = 0;
      fr.forEach((p, i) => { if (p.length < fr[k].length) k = i; });
      if (nb_lignes(mesure, fr[k], SERIF, 44, 860) <= 2 && nb_lignes(mesure, en[k], SERIF, 34, 860, { italic: true }) <= 2)
        this.sousTitres = [fr[k], en[k]];
    }
    const finBulles = this.bulles.length ? this.bulles[this.bulles.length - 1][2] + 0.7 : 0;
    this.tSousTitres = Math.max(this.titre.length ? 2.4 : 1.8, finBulles);
  }

  humeur(i, t) {
    const [p] = this.persos[i];
    for (const [, k, debut] of this.bulles) if (k === i) return t > debut ? p.humeur : "neutre";
    return p.humeur;
  }

  dessiner(ctx, t) {
    chrome(ctx, this.label, t, this.ref);
    if (this.final) {
      const g = prog(t, 0.0, 1.2);
      if (g > 0) {
        ctx.set_source(ctx.radial_gradient(W / 2, 940, 40, W / 2, 940, 520,
          [[0, 1, 0.92, 0.70, 0.5 * g], [1, 1, 0.92, 0.70, 0]]));
        ctx.paint();
      }
    }
    const size = this.tailleTitre;
    this.titre.forEach((ligne, i) =>
      fade_text(ctx, t, 0.1 + 0.6 * i, ligne, W / 2, 455 + i * size * 1.28, SERIF, size, BROWN, { bold: true, maxw: 1000 }));

    ctx.save(); ctx.translate(0, -60);
    this.persos.forEach(([, sp], i) => {
      const [x, y, s, debut] = this.places[i];
      const h = this.humeur(i, t);
      pop(ctx, t, debut, x, y, () => dessinerPerso(ctx, sp, x, y, s, t, h));
    });
    if (this.persos.length === 2 && this.titre.length && !this.final) {
      const p = prog(t, 0.9, 0.6);
      if (p > 0 && this.persos.some(([pp]) => pp.humeur !== "neutre")) {
        ctx.set_source_rgba(...LINE, p); ctx.set_line_width(3);
        ctx.move_to(W / 2, 760); ctx.line_to(W / 2, 760 + 450 * ease_out(p)); ctx.stroke();
      }
    }
    this.persos.forEach(([, sp], i) => {
      const [x, y, s, debut] = this.places[i];
      const h = this.humeur(i, t);
      if (h === "neutre") return;
      const haut = teteHaut(sp, y, s);
      const sx = x < W / 2 ? Math.min(980, x + 130) : Math.min(980, x + 120);
      const b = this.bulles.find((bb) => bb[1] === i);
      const d = !this.bulles.length ? debut + 1.0 : (b ? b[2] : debut) + 0.2;
      if (h === "doute") big_symbol(ctx, t, d, "?", sx, haut + 10, 85);
      else if (h === "surprise") big_symbol(ctx, t, d, "!", sx, haut + 10, 85);
      else {
        [[sx, haut + 130], [sx + 60, haut + 50], [sx - 25, haut]].forEach(([hx, hy], k) => {
          const pk = prog(t, d + k * 0.25, 0.5);
          if (pk > 0) heart(ctx, Math.min(1000, hx), hy - Math.max(0, t - d) * 10, 1.4 * ease_back(pk), HEART, pk * 0.9);
        });
      }
    });
    this.bulles.forEach(([texte, k, debut], idx) => {
      const [x, y, s] = this.places[k];
      const cx = Math.min(Math.max(x + (x < W / 2 ? 70 : -50), 330), 750);
      const cy = 560 + 80 * idx;
      bubble(ctx, t, debut, texte, cx, cy, x, teteHaut(this.persos[k][1], y, s) - 30, { w: 520, italic: true });
    });
    if (this.final)
      sparkles(ctx, t, [[170, 720, 26], [920, 700, 30], [330, 860, 18], [760, 830, 20],
        [540, 650, 22], [980, 950, 16], [110, 980, 18]], 1.0);
    ctx.restore();

    if (this.sousTitres[0]) captions(ctx, t, this.tSousTitres, ...this.sousTitres);
    if (this.final) {
      const p = prog(t, this.tSousTitres + 1.8, 0.6);
      if (p > 0) {
        ctx.save(); rrect(ctx, W / 2 - 300, 1580 + (1 - p) * 20, 600, 74, 37);
        ctx.set_source_rgba(...BROWN, p); ctx.fill(); ctx.restore();
        ctext(ctx, "Enregistre pour méditer  ♡", W / 2, 1628 + (1 - p) * 20, SANS, 30, BG, { alpha: p, maxw: 900 });
      }
    }
  }
}

// Scènes gardées : une par slide qui a une voix ou des personnages.
export function slidesGardees(etude) {
  return etude.slides.filter((s) => (s.voix || "").trim() || s.persos.length);
}

// durees[i] = durée de la voix de la scène i (en s), ou null si pas de voix
export function plan(etude, specs, dureesVoix, mesure, avertir) {
  const gardees = slidesGardees(etude);
  const scenes = [], pistes = [];
  let debut = 0;
  gardees.forEach((s, i) => {
    const v = dureesVoix[i];
    let duree = Math.max(MINIMUM, v != null ? v + MARGE_VOIX : 0);
    if (i === gardees.length - 1) duree += BONUS_FINAL;
    duree = Math.round(duree * 30) / 30;
    scenes.push(new Scene(s, specs, i === gardees.length - 1, duree, mesure, avertir));
    if (v != null) pistes.push({ scene: i, debut: debut + DEBUT_VOIX });
    debut += duree;
  });
  return { scenes, pistes, total: debut };
}

// Dessine l'image de la scène i au temps t (s) sur le contexte « cairo » ctx.
export function image(ctx, scenes, i, t) {
  const sc = scenes[i];
  ctx.set_source_rgb(...BG); ctx.paint();
  rrect(ctx, 50, 50, W - 100, H - 100, 14);
  ctx.set_source_rgb(...LINE); ctx.set_line_width(3); ctx.stroke();
  ctx.push_group();
  sc.dessiner(ctx, t * SLOW);
  ctx.pop_group_to_source();
  let a = 1.0;
  if (i > 0) a = Math.min(a, t / FONDU);
  if (i < scenes.length - 1) a = Math.min(a, (sc.duree - t) / FONDU);
  ctx.paint_with_alpha(clamp(a));
}
