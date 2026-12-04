// Composition des scènes du Reel à partir du bloc — transcription de reel/reel.py (garder identiques).
import {
  BG, BROWN, HEART, LINE, SANS, SERIF, W, H, big_symbol, bubble, captions, chrome, clamp, ctext,
  ease_back, ease_out, fade_text, font, heart, nb_lignes, pop, prog, rrect, sparkles, wrap,
} from "./dessin.js";
import { dessiner as dessinerPerso } from "./personnages.js";
import { dessinerDecor, dessinerDevant, trouverDecor, FEN } from "./decors.js";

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

export function couperTitre(ctx, texte, size, maxw) {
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

// Bouton de fin du Reel : la phrase PARTAGE du bloc, sinon une des phrases par défaut (choisie d'après le livre).
const APPELS = ["Enregistre pour méditer  ♡", "Envoie-le à quelqu'un qui en a besoin  ↗", "Partage-le à une personne qui compte pour toi  ↗"];
// Bouton de fin : une ligne si elle tient, sinon deux lignes équilibrées (coupure stable entre les deux moteurs).
export function lignesAppel(ctx, texte) {
  font(ctx, SANS, 30);
  if (ctx.text_extents(texte).x_advance <= 760) return [texte];
  const mots = texte.split(" ");
  let best = null;
  for (let i = 1; i < mots.length; i++) {
    const a = mots.slice(0, i).join(" "), b = mots.slice(i).join(" ");
    const e = Math.abs(ctx.text_extents(a).x_advance - ctx.text_extents(b).x_advance);
    if (!best || e < best[0]) best = [e, [a, b]];
  }
  return best ? best[1] : [texte];
}

export function appelPartage(etude) {
  if ((etude.partage || "").trim()) return typoFr(etude.partage.trim());
  const n = [...(etude.livre || "")].reduce((s, c) => s + c.codePointAt(0), 0);
  return APPELS[n % APPELS.length];
}

// Ouverture de bouche image par image (30 i/s) à partir du son d'une voix (mono, n'importe quel taux).
export function enveloppe(echantillons, taux) {
  const pas = taux / 30, n = Math.ceil(echantillons.length / pas);
  const rms = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const a = Math.floor(k * pas), b = Math.min(echantillons.length, Math.floor((k + 1) * pas));
    let s = 0; for (let i = a; i < b; i++) s += echantillons[i] * echantillons[i];
    rms[k] = Math.sqrt(s / Math.max(1, b - a));
  }
  const m = rms.reduce((a, v) => Math.max(a, v), 0) || 1;
  return rms.map((v) => { const o = Math.min(1, v / (0.6 * m)); return o < 0.12 ? 0 : o; });
}

export class Scene {
  // voix : { duree, env } (env = ouverture de bouche par image) ou null ; appel : texte du bouton final
  constructor(slide, specs, final, duree, mesure, avertir = () => {}, infoVoix = null, appel = APPELS[0], decors = null) {
    this.slide = slide; this.final = final; this.duree = duree; this.appel = appel;
    this.decors = decors;
    this.decor = trouverDecor(decors, slide.lieu);
    if (slide.lieu && !this.decor) avertir(`« ${slide.etiquette} » : décor « ${slide.lieu} » inconnu, scène sans décor.`);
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
    const orateur = orateurDe(persos);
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

    // qui parle et quand (temps réel de la scène) : seulement celui qui dit les citations « … », et
    // seulement pendant elles. Le récit de la narratrice ne fait bouger aucune bouche.
    this.parole = null;
    const iv = infoVoix;
    if (iv && persos.length && iv.env && this.bulles.length) {
      let plages;
      if (iv.citation) plages = iv.citation; // voix générée par morceaux : moments exacts
      else {
        // une seule voix : moments estimés d'après la place de chaque citation dans le texte
        const L = iv.texte.length;
        plages = [...iv.texte.matchAll(/«[^»]*»/g)].map((m) => [iv.duree * m.index / L, iv.duree * (m.index + m[0].length) / L]);
      }
      this.parole = { qui: orateur, plages: plages.map(([a, b]) => [DEBUT_VOIX + a, DEBUT_VOIX + b]), env: iv.env };
    }
  }

  // ouverture de la bouche du personnage i au temps réel tr (null s'il ne parle pas)
  bouche(i, tr) {
    const p = this.parole;
    if (!p || p.qui !== i || tr == null || !p.plages.some(([a, b]) => tr >= a && tr <= b)) return null;
    return p.env[Math.floor((tr - DEBUT_VOIX) * 30)] || 0;
  }

  humeur(i, t) {
    const [p] = this.persos[i];
    for (const [, k, debut] of this.bulles) if (k === i) return t > debut ? p.humeur : "neutre";
    return p.humeur;
  }

  dessiner(ctx, t, tr = null) {
    chrome(ctx, this.label, t, this.ref);
    if (this.decor) dessinerDecor(ctx, this.decors, this.decor, t);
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
      const h = this.humeur(i, t), b = this.bouche(i, tr);
      pop(ctx, t, debut, x, y, () => dessinerPerso(ctx, sp, x, y, s, t, h, 1.0, b));
    });
    if (this.decor) { ctx.save(); ctx.translate(0, 60); dessinerDevant(ctx, this.decors, this.decor, t); ctx.restore(); }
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
        const lignes = lignesAppel(ctx, this.appel);
        const larg = Math.max(600, ...lignes.map((l) => ctx.text_extents(l).x_advance + 90));
        const h = 74 + (lignes.length - 1) * 40;
        ctx.save(); rrect(ctx, W / 2 - larg / 2, 1580 + (1 - p) * 20, larg, h, 37);
        ctx.set_source_rgba(...BROWN, p); ctx.fill(); ctx.restore();
        ctext(ctx, lignes.join("\n"), W / 2, 1628 + (1 - p) * 20, SANS, 30, BG, { alpha: p, maxw: 900, lh: 40 / 30 });
      }
    }
  }
}

// Scènes gardées : une par slide qui a une voix ou des personnages.
// Celui qui dit les citations « … » d'une scène : le premier qui a une humeur, sinon le premier qui ne flotte pas.
// persos : [[perso du bloc, spec]…] (3 au plus).
export function orateurDe(persos) {
  let o = persos.findIndex(([p]) => p.humeur !== "neutre");
  if (o < 0) o = Math.max(0, persos.findIndex(([, sp]) => sp.mouvement.type !== "flotte"));
  return o;
}

// Un personnage parle-t-il avec une voix d'homme ? (champ « voix » du dessin, sinon son type)
export function voixHomme(spec) {
  if (!spec) return false;
  if (spec.voix) return spec.voix === "homme";
  const t = (spec.description?.type || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (["femme", "fille"].includes(t)) return false;
  if (["homme", "geant", "garcon", "ange"].includes(t)) return true;
  return !!spec.barbe;
}

// Morceaux de la VOIX d'une slide : le récit (voix de la narratrice) et les paroles « … » d'un homme
// (voix d'homme). null si la slide n'a pas de parole d'homme : une seule voix, comme avant.
export function segmentsVoix(slide, specs) {
  const voix = (slide.voix || "").trim();
  const persos = slide.persos.filter((p) => specs[p.id]).map((p) => [p, specs[p.id]]).slice(0, 3);
  if (!persos.length || !/«[^»]+»/.test(voix)) return null;
  const [, sp] = persos[orateurDe(persos)];
  if (!voixHomme(sp)) return null;
  const segs = [];
  let i = 0;
  for (const m of voix.matchAll(/«\s*(.+?)\s*»/g)) {
    const avant = voix.slice(i, m.index).trim();
    if (/[\p{L}\p{N}]/u.test(avant)) segs.push({ texte: avant, homme: false });
    segs.push({ texte: m[1], homme: true });
    i = m.index + m[0].length;
  }
  const fin = voix.slice(i).trim();
  if (/[\p{L}\p{N}]/u.test(fin)) segs.push({ texte: fin, homme: false });
  return segs;
}

export function slidesGardees(etude) {
  return etude.slides.filter((s) => (s.voix || "").trim() || s.persos.length);
}

// durees[i] = durée de la voix de la scène i (en s), ou null si pas de voix ; envs[i] = enveloppe de bouche
// citations[i] = [[début, fin]…] (s) des paroles d'homme dans la voix i, quand elle a été générée par morceaux
export function plan(etude, specs, dureesVoix, mesure, avertir, envs = [], decors = null, citations = []) {
  const gardees = slidesGardees(etude);
  const scenes = [], pistes = [];
  let debut = 0;
  gardees.forEach((s, i) => {
    const v = dureesVoix[i];
    let duree = Math.max(MINIMUM, v != null ? v + MARGE_VOIX : 0);
    if (i === gardees.length - 1) duree += BONUS_FINAL;
    duree = Math.round(duree * 30) / 30;
    const voix = v != null ? { duree: v, env: envs[i] || null, texte: s.voix || "", citation: citations[i] || null } : null;
    scenes.push(new Scene(s, specs, i === gardees.length - 1, duree, mesure, avertir, voix, appelPartage(etude), decors));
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
  sc.dessiner(ctx, t * SLOW, t);
  ctx.pop_group_to_source();
  let a = 1.0;
  if (i > 0) a = Math.min(a, t / FONDU);
  if (i < scenes.length - 1) a = Math.min(a, (sc.duree - t) / FONDU);
  ctx.paint_with_alpha(clamp(a));
}

// ---------- Reel verset (10 à 15 s) : le verset de la dernière slide apparaît mot à mot avec la voix ----------
export class SceneVerset {
  // infoVoix : { duree, env } ou null (sans voix, les mots apparaissent sur 6 s)
  constructor(etude, specs, mesure, infoVoix = null, appel = APPELS[0], decors = null) {
    const s = etude.slides[etude.slides.length - 1];
    this.final = true;
    this.decors = decors;
    this.decor = trouverDecor(decors, s.lieu);
    this.appel = appel;
    this.ref = typoRef(s.ref || "");
    this.label = "UN VERSET À GARDER";
    this.texte = typoFr(s.titre);
    this.voix = infoVoix;
    const dureeMots = infoVoix ? infoVoix.duree : 6;
    this.duree = Math.round(Math.max(8, (infoVoix ? infoVoix.duree + MARGE_VOIX : 7) + BONUS_FINAL + 1) * 30) / 30;
    // mise en page fixe : les mots ne bougent pas quand les suivants apparaissent
    let lignes, size;
    // la plus grande taille qui tient sur 2 lignes ; à défaut, 3 lignes à la plus petite taille
    for (size of [92, 84, 76, 68, 60]) { lignes = couperTitre(mesure, this.texte, size, 940); if (lignes.length <= 2) break; }
    this.taille = size;
    font(mesure, SERIF, size, { bold: true });
    const espace = mesure.text_extents(" ").x_advance;
    const total = this.texte.length;
    let pos = 0;
    this.mots = [];
    lignes.forEach((ligne, li) => {
      const mots = ligne.split(" ");
      const larg = mesure.text_extents(ligne).x_advance;
      let x = W / 2 - larg / 2;
      for (const m of mots) {
        const i = this.texte.indexOf(m, pos); pos = i + m.length;
        this.mots.push({ m, x, ligne: li, t: DEBUT_VOIX + dureeMots * Math.max(0, i) / total });
        x += mesure.text_extents(m).x_advance + espace;
      }
    });
    this.y0 = 560 - (lignes.length - 1) * size * 0.64 + 120;
    const ps = s.persos.filter((p) => specs[p.id]).slice(0, 3);
    this.persos = ps.map((p) => [p, specs[p.id]]);
    let qui = this.persos.findIndex(([, sp]) => sp.mouvement.type !== "flotte");
    this.qui = qui < 0 ? 0 : qui;
    this.finMots = DEBUT_VOIX + dureeMots;
  }

  dessiner(ctx, t, tr = null) {
    tr = tr ?? t / SLOW;
    chrome(ctx, this.label, t, this.ref);
    const basVerset = this.y0 + (this.mots.length ? this.mots[this.mots.length - 1].ligne : 0) * this.taille * 1.28 + 40;
    this.fenetre = { x: FEN.x, y: Math.max(FEN.y, basVerset), w: FEN.w, h: FEN.y + FEN.h - Math.max(FEN.y, basVerset) };
    if (this.decor) dessinerDecor(ctx, this.decors, this.decor, t, this.fenetre);
    const g = prog(t, 0.0, 1.2);
    if (g > 0) {
      ctx.set_source(ctx.radial_gradient(W / 2, 1000, 40, W / 2, 1000, 560, [[0, 1, 0.92, 0.70, 0.5 * g], [1, 1, 0.92, 0.70, 0]]));
      ctx.paint();
    }
    font(ctx, SERIF, this.taille, { bold: true });
    for (const w of this.mots) {
      const p = ease_out(prog(tr, w.t, 0.35));
      if (p <= 0) continue;
      ctx.set_source_rgba(...BROWN, p);
      ctx.show_text_at(w.m, w.x, this.y0 + w.ligne * this.taille * 1.28 + (1 - p) * 14);
    }
    const n = this.persos.length;
    const pos = n === 1 ? [540] : n === 2 ? [320, 760] : [250, 540, 830];
    ctx.save(); ctx.translate(0, -60);
    this.persos.forEach(([p, sp], i) => {
      const y = this.decor ? (sp.mouvement.type === "flotte" ? 1150 : 1200) : (sp.mouvement.type === "flotte" ? 1250 : 1300);
      let b = null;
      if (i === this.qui && this.voix && this.voix.env && tr >= DEBUT_VOIX && tr <= this.finMots)
        b = this.voix.env[Math.floor((tr - DEBUT_VOIX) * 30)] || 0;
      pop(ctx, t, 0.3 + 0.3 * i, pos[i], y, () => dessinerPerso(ctx, sp, pos[i], y, n === 3 ? 0.7 : 0.8, t, p.humeur, 1.0, b));
    });
    if (this.decor) { ctx.save(); ctx.translate(0, 60); dessinerDevant(ctx, this.decors, this.decor, t, this.fenetre); ctx.restore(); }
    sparkles(ctx, t, [[170, 760, 26], [920, 740, 30], [330, 900, 18], [760, 870, 20], [980, 990, 16], [110, 1020, 18]], 1.0);
    ctx.restore();
    const p = prog(tr, this.finMots + 0.6, 0.6);
    if (p > 0) {
      const lignes = lignesAppel(ctx, this.appel);
      const larg = Math.max(600, ...lignes.map((l) => ctx.text_extents(l).x_advance + 90));
      const h = 74 + (lignes.length - 1) * 40;
      ctx.save(); rrect(ctx, W / 2 - larg / 2, 1580 + (1 - p) * 20, larg, h, 37);
      ctx.set_source_rgba(...BROWN, p); ctx.fill(); ctx.restore();
      ctext(ctx, lignes.join("\n"), W / 2, 1628 + (1 - p) * 20, SANS, 30, BG, { alpha: p, maxw: 900, lh: 40 / 30 });
    }
  }
}
