// Personnages chibi à pièces — transcription de reel/personnages.py (garder les deux identiques).
import {
  BROWN, GOLD, SKIN, VEIL, WHITE, arms, cheeks, ellipse, eyes, fill_stroke, robe, shadow, smile,
} from "./dessin.js";

const PI = Math.PI;

// ---------- pièces ----------
function p_lueur(ctx, glow = 1.0) {
  ctx.set_source(ctx.radial_gradient(0, -200, 20, 0, -200, 330,
    [[0, 1, 0.93, 0.70, 0.55 * glow], [1, 1, 0.93, 0.70, 0]]));
  ctx.arc(0, -200, 330, 0, 2 * PI); ctx.fill();
}

function p_ailes(ctx, t, couleur, contour) {
  const flap = Math.sin(t * 5) * 0.12;
  for (const side of [-1, 1]) {
    ctx.save(); ctx.translate(side * 50, -130); ctx.rotate(side * (0.55 + flap));
    ctx.move_to(0, 0);
    ctx.curve_to(side * 40, -120, side * 150, -110, side * 140, -20);
    ctx.curve_to(side * 130, 20, side * 110, 30, side * 95, 25);
    ctx.curve_to(side * 90, 55, side * 60, 60, side * 50, 45);
    ctx.curve_to(side * 40, 70, side * 15, 60, 0, 0);
    fill_stroke(ctx, couleur, contour, 4);
    ctx.restore();
  }
}

function p_voile_arriere(ctx, hy, couleur) {
  ctx.move_to(-105, hy - 10);
  ctx.curve_to(-110, hy - 140, 110, hy - 140, 105, hy - 10);
  ctx.curve_to(115, hy + 120, 120, -40, 95, -60);
  ctx.line_to(-95, -60);
  ctx.curve_to(-120, -40, -115, hy + 120, -105, hy - 10);
  fill_stroke(ctx, couleur);
}

// Capuche d'homme : entoure la tête et s'arrête aux épaules (contrairement au voile).
function p_capuche_arriere(ctx, hy, couleur) {
  ctx.move_to(-104, hy + 20);
  ctx.curve_to(-112, hy - 140, 112, hy - 140, 104, hy + 20);
  ctx.curve_to(106, hy + 70, 96, hy + 100, 70, hy + 104);
  ctx.line_to(-70, hy + 104);
  ctx.curve_to(-96, hy + 100, -106, hy + 70, -104, hy + 20);
  fill_stroke(ctx, couleur);
}

function p_ceinture(ctx, c) {
  ctx.set_source_rgb(...c.couleur);
  if (c.type === "bande") { ctx.rectangle(...c.rect); ctx.fill(); }
  else {
    ctx.set_line_width(c.epaisseur);
    ctx.move_to(-c.demi, c.y); ctx.line_to(c.demi, c.y); ctx.stroke();
  }
}

// Écharpe en travers de la robe, de l'épaule gauche à la hanche droite (Jésus).
function p_echarpe(ctx, couleur) {
  ctx.move_to(-55, -150); ctx.line_to(-25, -165);
  ctx.curve_to(10, -130, 50, -85, 84, -58); ctx.line_to(84, -30);
  ctx.curve_to(45, -60, 0, -105, -55, -150); ctx.close_path();
  fill_stroke(ctx, couleur);
}

// Visage dans l'ombre (Satan) : pas de traits, seulement deux reflets pâles sous la capuche.
const OMBRE_VISAGE = [0.22, 0.19, 0.23];
function p_yeux_ombre(ctx, y, ecart) {
  ctx.set_source_rgba(0.93, 0.80, 0.45, 0.9);
  for (const dx of [-ecart, ecart]) { ellipse(ctx, dx, y, 10, 4); ctx.fill(); }
}

function p_mains_jointes(ctx) {
  ctx.save(); ctx.translate(0, -112); ellipse(ctx, 0, 0, 26, 34);
  fill_stroke(ctx, SKIN); ctx.restore();
}

function p_baton(ctx, h) {
  ctx.set_source_rgb(0.55, 0.40, 0.28); ctx.set_line_width(12); ctx.set_line_cap("round");
  ctx.move_to(118, 0); ctx.line_to(118, -h - 70); ctx.stroke();
  ctx.arc(100, -h - 70, 18, -PI, 0); ctx.stroke();
}

// ---------- objets tenus (dessinés devant le corps, après les bras) ----------
const PARCHEMIN = [0.96, 0.92, 0.80];

function p_rouleau(ctx, h) {
  const y = -h * 0.62;
  ctx.rectangle(-34, y - 12, 68, 24); fill_stroke(ctx, PARCHEMIN, BROWN, 3);
  for (const dx of [-38, 38]) { ellipse(ctx, dx, y, 9, 15); fill_stroke(ctx, [0.88, 0.80, 0.62], BROWN, 3); }
}

function p_harpe(ctx, h) {
  const x0 = -112, y0 = -h * 0.40;
  ctx.move_to(x0 - 24, y0 - 70); ctx.curve_to(x0 - 30, y0 + 10, x0 + 30, y0 + 10, x0 + 24, y0 - 70);
  ctx.set_source_rgb(...GOLD); ctx.set_line_width(9); ctx.set_line_cap("round"); ctx.stroke();
  ctx.move_to(x0 - 26, y0 - 66); ctx.line_to(x0 + 26, y0 - 66); ctx.stroke();
  ctx.set_source_rgb(...BROWN); ctx.set_line_width(2);
  for (const dx of [-12, 0, 12]) { ctx.move_to(x0 + dx, y0 - 64); ctx.line_to(x0 + dx, y0 - 8); ctx.stroke(); }
}

function p_lampe(ctx, h, t) {
  const x0 = 92, y0 = -h * 0.30;
  ellipse(ctx, x0, y0, 26, 12); fill_stroke(ctx, [0.80, 0.52, 0.32], BROWN, 3);
  const fl = 1 + 0.08 * Math.sin(t * 9);
  ctx.move_to(x0 + 18, y0 - 8);
  ctx.curve_to(x0 + 8, y0 - 26 * fl, x0 + 22, y0 - 40 * fl, x0 + 24, y0 - 46 * fl);
  ctx.curve_to(x0 + 34, y0 - 30 * fl, x0 + 32, y0 - 16, x0 + 18, y0 - 8);
  ctx.set_source_rgb(0.98, 0.75, 0.30); ctx.fill();
}

function p_coffret(ctx, h) {
  const y = -h * 0.62;
  ctx.rectangle(-30, y - 20, 60, 42); fill_stroke(ctx, GOLD, BROWN, 3);
  ctx.set_source_rgb(0.78, 0.38, 0.34); ctx.rectangle(-5, y - 20, 10, 42); ctx.fill();
  ctx.rectangle(-30, y - 2, 60, 8); ctx.fill();
}

function p_casque(ctx, hy, couleur) {
  ctx.move_to(-92, hy - 10);
  ctx.curve_to(-96, hy - 140, 96, hy - 140, 92, hy - 10);
  ctx.curve_to(60, hy - 40, -60, hy - 40, -92, hy - 10);
  fill_stroke(ctx, couleur);
  ctx.move_to(-30, hy - 108); ctx.curve_to(-20, hy - 170, 40, hy - 170, 48, hy - 104);
  ctx.set_source_rgb(0.78, 0.30, 0.28); ctx.set_line_width(20); ctx.set_line_cap("round"); ctx.stroke();
}

function p_boucles_arriere(ctx, hy, couleur) {
  ctx.set_source_rgb(...couleur);
  for (const [cx, cy, r] of [[-70, -30, 32], [70, -30, 32], [-50, -70, 36], [50, -70, 36], [0, -85, 40], [-80, 5, 26], [80, 5, 26]]) {
    ctx.arc(cx, hy + cy, r, 0, 2 * PI); ctx.fill();
  }
}

function p_boucles_avant(ctx, hy, couleur) {
  ctx.set_source_rgb(...couleur);
  ellipse(ctx, -25, hy - 62, 45, 26); ctx.fill(); ellipse(ctx, 28, hy - 60, 42, 24); ctx.fill();
}

function p_cheveux_longs_arriere(ctx, hy, couleur) {
  ctx.move_to(-88, hy - 10);
  ctx.curve_to(-100, hy - 110, 100, hy - 110, 88, hy - 10);
  ctx.curve_to(100, hy + 70, 95, hy + 120, 70, hy + 130);
  ctx.line_to(-70, hy + 130);
  ctx.curve_to(-95, hy + 120, -100, hy + 70, -88, hy - 10);
  fill_stroke(ctx, couleur);
}

function p_frange(ctx, hy, couleur) {
  ctx.set_source_rgb(...couleur);
  ctx.move_to(-78, hy - 10); ctx.curve_to(-70, hy - 80, 70, hy - 80, 78, hy - 10);
  ctx.curve_to(40, hy - 50, -40, hy - 50, -78, hy - 10); ctx.fill();
}

// Cheveux courts pour une tête nue : un casque de cheveux sur le haut du crâne, avec une petite frange.
function p_cheveux_courts(ctx, hy, rx, ry, couleur) {
  ctx.move_to(-rx - 2, hy + 4);
  ctx.curve_to(-rx - 10, hy - ry - 28, rx + 10, hy - ry - 28, rx + 2, hy + 4);
  ctx.curve_to(rx * 0.6, hy - 34, rx * 0.25, hy - 58, 0, hy - 44);
  ctx.curve_to(-rx * 0.25, hy - 58, -rx * 0.6, hy - 34, -rx - 2, hy + 4);
  ctx.close_path();
  fill_stroke(ctx, couleur);
}

function p_barbe(ctx, hy, couleur, contour, courte = false) {
  const b = courte ? 0.68 : 1; // barbe courte : s'arrête au menton
  ctx.move_to(-78, hy + 5);
  ctx.curve_to(-85, hy + 120 * b, -30, hy + 160 * b, 0, hy + 165 * b);
  ctx.curve_to(30, hy + 160 * b, 85, hy + 120 * b, 78, hy + 5);
  ctx.curve_to(50, hy + 50, -50, hy + 50, -78, hy + 5);
  fill_stroke(ctx, couleur, contour, 3);
}

function p_moustache(ctx, hy, couleur) {
  ctx.set_source_rgb(...couleur);
  ellipse(ctx, -20, hy + 42, 26, 12); ctx.fill(); ellipse(ctx, 20, hy + 42, 26, 12); ctx.fill();
}

function p_turban(ctx, hy, couleur, bande) {
  ctx.move_to(-88, hy - 30);
  ctx.curve_to(-95, hy - 135, 95, hy - 135, 88, hy - 30);
  ctx.curve_to(40, hy - 50, -40, hy - 50, -88, hy - 30);
  fill_stroke(ctx, couleur);
  if (bande) {
    ctx.set_source_rgb(...bande); ctx.set_line_width(10);
    ctx.move_to(-84, hy - 52); ctx.curve_to(-30, hy - 70, 30, hy - 70, 84, hy - 52); ctx.stroke();
  }
}

function p_voile_avant(ctx, hy, couleur) {
  ctx.set_source_rgb(...couleur);
  ctx.move_to(-96, hy + 10); ctx.curve_to(-100, hy - 120, 100, hy - 120, 96, hy + 10);
  ctx.curve_to(90, hy - 70, -90, hy - 70, -96, hy + 10); ctx.fill_preserve();
  ctx.set_source_rgb(...BROWN); ctx.set_line_width(4); ctx.stroke();
}

function p_couronne(ctx, hy, couleur) {
  const y0 = hy - 62;
  ctx.move_to(-62, y0);
  let i = 0;
  for (let x = -62; x < 63; x += 31, i++) ctx.line_to(x, y0 - (i % 2 === 0 ? 48 : 22));
  ctx.line_to(62, y0); ctx.close_path();
  fill_stroke(ctx, couleur, BROWN, 4);
}

function p_sourcils(ctx, hy, couleur, lift) {
  ctx.set_source_rgb(...couleur); ctx.set_line_width(7); ctx.set_line_cap("round");
  ctx.move_to(-48, hy - 22 - lift * 0.3); ctx.line_to(-18, hy - 26 - lift); ctx.stroke();
  ctx.move_to(48, hy - 22 - lift * 0.3); ctx.line_to(18, hy - 26 - lift); ctx.stroke();
}

function p_bouche_o(ctx, x, y) {
  ctx.set_source_rgb(...BROWN); ellipse(ctx, x, y, 9, 12); ctx.fill();
}

// Bouche qui parle : o = ouverture de 0 à 1 (suit le volume de la voix).
function p_bouche_parle(ctx, x, y, o) {
  const ry = 3 + 12 * o;
  ctx.set_source_rgb(...BROWN); ellipse(ctx, x, y, 12, ry); ctx.fill();
  if (o > 0.3) { ctx.set_source_rgb(0.93, 0.55, 0.55); ellipse(ctx, x, y + ry * 0.45, 7, ry * 0.4); ctx.fill(); }
}

function p_aureole(ctx, hy, t) {
  ctx.set_source_rgb(...GOLD); ctx.set_line_width(10);
  ellipse(ctx, 0, hy - 125 + Math.sin(t * 3) * 4, 60, 16); ctx.stroke();
}

// ---------- assemblage ----------
// bouche : null (ne parle pas) ou ouverture 0..1 quand le personnage parle
export function dessiner(ctx, spec, x, y, s, t, humeur = "neutre", glow = 1.0, bouche = null) {
  const mv = spec.mouvement;
  s = s * (spec.echelle ?? 1.0);
  const osc = Math.sin(t * mv.vitesse + (mv.phase || 0)) * mv.amplitude;
  if (mv.type === "flotte") {
    shadow(ctx, x, y + 40 * s, spec.ombre * s);
    ctx.save(); ctx.translate(x, y + osc - 30 * s); ctx.scale(s, s);
  } else {
    shadow(ctx, x, y, spec.ombre * s);
    ctx.save(); ctx.translate(x, y + osc); ctx.scale(s, s);
  }
  const tete = spec.tete, hy = tete.y;
  const yeux_fermes = spec.yeux.fermes || (spec.yeux.fermes_si || []).includes(humeur);

  if (spec.lueur && glow > 0) p_lueur(ctx, glow);
  if (spec.ailes) p_ailes(ctx, t, spec.ailes.couleur, spec.ailes.contour);
  const cv = spec.cheveux;
  if (cv && cv.style === "longs") p_cheveux_longs_arriere(ctx, hy, cv.couleur);
  const coiffe = spec.coiffe;
  if (coiffe && coiffe.type === "voile") p_voile_arriere(ctx, hy, coiffe.couleur);
  else if (coiffe && coiffe.type === "capuche") p_capuche_arriere(ctx, hy, coiffe.couleur);
  const r = spec.robe;
  robe(ctx, 0, 0, r.haut, r.bas, r.h, r.couleur);
  if (spec.ceinture) p_ceinture(ctx, spec.ceinture);
  if (spec.echarpe) p_echarpe(ctx, spec.echarpe.couleur);
  if ((spec.mains_jointes_si || []).includes(humeur)) p_mains_jointes(ctx);
  else arms(ctx, 0, 0, r.h, spec.bras.ecart, r.couleur);
  if (spec.baton) p_baton(ctx, r.h);

  if (cv && cv.style === "boucles") p_boucles_arriere(ctx, hy, cv.couleur);
  const ombre = spec.visage === "ombre";
  ellipse(ctx, 0, hy, tete.rx, tete.ry); fill_stroke(ctx, ombre ? OMBRE_VISAGE : SKIN);
  if (cv && cv.style === "boucles") p_boucles_avant(ctx, hy, cv.couleur);
  if (spec.barbe) {
    const b = spec.barbe;
    p_barbe(ctx, hy, b.couleur, b.contour, !!b.courte);
    p_moustache(ctx, hy, b.moustache);
  }
  if (cv && cv.style === "frange") p_frange(ctx, hy, cv.couleur);
  if (cv && (cv.style === "courts" || cv.style === "longs")) p_cheveux_courts(ctx, hy, tete.rx, tete.ry, cv.couleur);
  if (coiffe) {
    if (coiffe.type === "turban") p_turban(ctx, hy, coiffe.couleur, coiffe.bande);
    else if (coiffe.type === "voile" || coiffe.type === "capuche") p_voile_avant(ctx, hy, coiffe.couleur);
    else if (coiffe.type === "casque") p_casque(ctx, hy, coiffe.couleur);
    else if (coiffe.type === "couronne") p_couronne(ctx, hy, coiffe.couleur);
  }
  const y_ = spec.yeux;
  if (ombre) p_yeux_ombre(ctx, hy + y_.dy, y_.ecart);
  else eyes(ctx, 0, hy + y_.dy, y_.ecart, t, y_.graine || 0, yeux_fermes);
  if (spec.sourcils && !ombre) {
    const lift = humeur === "doute" || humeur === "surprise" ? 10 : 0;
    p_sourcils(ctx, hy, spec.sourcils.couleur, lift);
  }
  let so = spec.sourire;
  if (ombre) { /* ni bouche ni joues */ }
  else if (bouche !== null && bouche > 0.08) p_bouche_parle(ctx, 0, hy + (so ? so.dy - 2 : spec.barbe ? 58 : 44), bouche);
  else if (humeur === "surprise") p_bouche_o(ctx, 0, hy + (so ? so.dy : 46) - 2);
  else if (so || humeur === "joie") {
    so = so || { dy: 46, w: 13 };
    smile(ctx, 0, hy + so.dy, so.w);
  }
  const j = spec.joues;
  if (!ombre) cheeks(ctx, 0, hy + j.dy, j.ecart);
  // objets tenus : dessinés en dernier pour ne pas être cachés par la barbe
  if (spec.objet === "rouleau") p_rouleau(ctx, r.h);
  else if (spec.objet === "harpe") p_harpe(ctx, r.h);
  else if (spec.objet === "lampe") p_lampe(ctx, r.h, t);
  else if (spec.objet === "coffret") p_coffret(ctx, r.h);
  if (spec.aureole) p_aureole(ctx, hy, t);
  ctx.restore();
}

// ---------- fabrication depuis la ligne PERSO ----------
export const COULEURS = {
  blanc: [0.99, 0.98, 0.95], blanche: [0.99, 0.98, 0.95],
  beige: [0.93, 0.89, 0.82], creme: [0.97, 0.92, 0.85],
  bleu: VEIL, bleue: VEIL, "bleu ciel": [0.62, 0.76, 0.88],
  rouge: [0.78, 0.38, 0.34], pourpre: [0.56, 0.33, 0.50], violet: [0.56, 0.33, 0.50], violette: [0.56, 0.33, 0.50],
  vert: [0.52, 0.66, 0.50], verte: [0.52, 0.66, 0.50],
  brun: [0.62, 0.46, 0.34], brune: [0.62, 0.46, 0.34], marron: [0.62, 0.46, 0.34],
  gris: [0.70, 0.68, 0.65], grise: [0.70, 0.68, 0.65],
  noir: [0.30, 0.25, 0.23], noire: [0.30, 0.25, 0.23],
  jaune: [0.93, 0.80, 0.45], dore: GOLD, doree: GOLD, or: GOLD,
  rose: [0.93, 0.70, 0.70], orange: [0.90, 0.62, 0.38], ocre: [0.80, 0.62, 0.40],
  // mots vagues que ChatGPT emploie parfois
  sombre: [0.30, 0.25, 0.23], fonce: [0.30, 0.25, 0.23], foncee: [0.30, 0.25, 0.23],
  clair: [0.97, 0.92, 0.85], claire: [0.97, 0.92, 0.85],
  sombres: [0.30, 0.25, 0.23], noirs: [0.30, 0.25, 0.23], noires: [0.30, 0.25, 0.23],
};
const CHEVEUX = {
  blanc: [0.97, 0.96, 0.93], blancs: [0.97, 0.96, 0.93], blanche: [0.99, 0.98, 0.96],
  gris: [0.75, 0.72, 0.68], grise: [0.75, 0.72, 0.68],
  brun: [0.42, 0.28, 0.20], bruns: [0.42, 0.28, 0.20], brune: [0.42, 0.28, 0.20], chatain: [0.52, 0.36, 0.24], chatains: [0.52, 0.36, 0.24],
  noir: [0.22, 0.17, 0.15], noirs: [0.22, 0.17, 0.15], noire: [0.22, 0.17, 0.15],
  blond: [0.93, 0.78, 0.45], blonds: [0.93, 0.78, 0.45], blonde: [0.93, 0.78, 0.45],
  roux: [0.78, 0.45, 0.25], rousse: [0.78, 0.45, 0.25],
};

const norm = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const echap = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function couleur(texte, table, defaut) {
  const t = norm(texte);
  for (const nom of Object.keys(table).sort((a, b) => b.length - a.length)) {
    if (new RegExp(`(^|[^a-z0-9_])${echap(nom)}($|[^a-z0-9_])`).test(t)) return table[nom];
  }
  return defaut;
}

function base(type) {
  if (type === "ange") return {
    mouvement: { type: "flotte", vitesse: 2.6, amplitude: 12 }, ombre: 70, lueur: true,
    ailes: { couleur: WHITE, contour: [0.86, 0.78, 0.62] },
    robe: { haut: 100, bas: 160, h: 160, couleur: WHITE },
    ceinture: { type: "ligne", couleur: GOLD, y: -12, demi: 76, epaisseur: 6 },
    bras: { ecart: 64 }, tete: { y: -240, rx: 85, ry: 82 },
    yeux: { dy: 8, ecart: 30, fermes: true }, sourire: { dy: 46, w: 14 },
    joues: { dy: 30, ecart: 50 },
  };
  if (type === "femme" || type === "fille") return {
    mouvement: { type: "bob", vitesse: 2.0, phase: 1, amplitude: 4 }, ombre: 90,
    robe: { haut: 104, bas: 168, h: 165, couleur: COULEURS.creme },
    bras: { ecart: 66 }, mains_jointes_si: ["priere"], tete: { y: -245, rx: 84, ry: 82 },
    yeux: { dy: 10, ecart: 30, graine: 1.9, fermes_si: ["priere"] }, sourire: { dy: 48, w: 13 },
    joues: { dy: 32, ecart: 50 },
  };
  return {
    mouvement: { type: "bob", vitesse: 2.2, amplitude: 4 }, ombre: 95,
    robe: { haut: 110, bas: 175, h: 165, couleur: COULEURS.beige },
    ceinture: { type: "bande", couleur: GOLD, rect: [-64, -105, 128, 16] },
    bras: { ecart: 70 }, mains_jointes_si: ["priere"], tete: { y: -250, rx: 92, ry: 88 },
    yeux: { dy: 5, ecart: 32, graine: 0.7, fermes_si: ["priere"] },
    sourcils: { couleur: [0.42, 0.30, 0.22] }, joues: { dy: 28, ecart: 52 },
  };
}

export function depuisDescription(p) {
  const type = norm(p.type);
  const enfant = ["enfant", "garcon", "fille", "bebe"].includes(type);
  const spec = base(type === "ange" ? "ange" : type === "femme" || type === "fille" ? "femme" : "homme");
  spec.id = p.id; spec.nom = p.nom || p.id; spec.description = p;
  if (enfant) { spec.echelle = 0.78; spec.robe.h = 150; }
  if (type === "geant") spec.echelle = 1.22;
  const age = norm(p.age), cheveux = norm(p.cheveux), coiffe = norm(p.coiffe);
  const vetement = norm(p.vetement), accessoire = norm(p.accessoire);
  const tout = [cheveux, coiffe, vetement, accessoire].join(" ");

  const defautCheveux = age.includes("age") || age.includes("vieux") ? CHEVEUX.gris : CHEVEUX.brun;
  if (cheveux.includes("barbe") && !enfant) {
    const cb = couleur(cheveux, CHEVEUX, defautCheveux);
    const clair = cb[0] + cb[1] + cb[2] > 2.4;
    spec.barbe = { couleur: cb, contour: clair ? [0.78, 0.74, 0.69] : BROWN, moustache: cb.map((c) => Math.min(1, c * 0.98)) };
    if (cheveux.includes("courte")) spec.barbe.courte = true;
    if (spec.sourcils) spec.sourcils.couleur = clair ? [0.75, 0.72, 0.68] : cb.map((c) => c * 0.8);
  }
  if (cheveux.includes("cheveux") || cheveux.includes("boucl") || (!cheveux.includes("barbe") && cheveux)) {
    const cc = couleur(cheveux.replace("barbe", ""), CHEVEUX, defautCheveux);
    const style = cheveux.includes("boucl") ? "boucles" : cheveux.includes("long") ? "longs" : "frange";
    spec.cheveux = { style, couleur: cc };
  }
  if (!spec.cheveux && !spec.barbe && type !== "ange") spec.cheveux = { style: "frange", couleur: defautCheveux };

  if (coiffe.includes("turban")) spec.coiffe = { type: "turban", couleur: couleur(coiffe, COULEURS, COULEURS.blanc), bande: GOLD };
  else if (coiffe.includes("capuche")) {
    spec.coiffe = { type: "capuche", couleur: couleur(coiffe, COULEURS, COULEURS.brun) };
    if (spec.cheveux && spec.cheveux.style === "longs") spec.cheveux.style = "frange";
  } else if (coiffe.includes("voile") || coiffe.includes("foulard")) {
    spec.coiffe = { type: "voile", couleur: couleur(coiffe, COULEURS, VEIL) };
    if (spec.cheveux && spec.cheveux.style === "longs") spec.cheveux.style = "frange";
  } else if (coiffe.includes("casque")) spec.coiffe = { type: "casque", couleur: couleur(coiffe, COULEURS, [0.72, 0.72, 0.74]) };
  else if (coiffe.includes("couronne")) spec.coiffe = { type: "couronne", couleur: couleur(coiffe, COULEURS, GOLD) };
  if (tout.includes("aureole")) spec.aureole = true;
  // la frange est faite pour dépasser d'un voile : sur une tête nue, ce sont des cheveux courts
  if (tout.includes("yeux fermes") || tout.includes("aveugle")) spec.yeux.fermes = true;
  if (spec.cheveux && spec.cheveux.style === "frange" && (!spec.coiffe || spec.coiffe.type === "couronne")) spec.cheveux.style = "courts";
  // un homme barbu sans coiffe a aussi des cheveux (de la couleur de sa barbe), sauf s'il est « chauve »
  if (spec.barbe && !spec.cheveux && (!spec.coiffe || spec.coiffe.type === "couronne"))
    spec.cheveux = { style: "courts", couleur: spec.barbe.couleur };
  if (cheveux.includes("chauve")) delete spec.cheveux;
  spec.generateur = GENERATEUR;

  // « robe blanche, écharpe rouge » : la couleur avant le mot va à la robe, celle d'après à l'écharpe
  const motEcharpe = ["echarpe", "etole", "manteau"].find((m) => vetement.includes(m));
  if (motEcharpe) {
    const [avant, apres] = [vetement.slice(0, vetement.indexOf(motEcharpe)), vetement.slice(vetement.indexOf(motEcharpe))];
    spec.robe.couleur = couleur(avant, COULEURS, spec.robe.couleur);
    spec.echarpe = { couleur: couleur(apres, COULEURS, COULEURS.rouge) };
    delete spec.ceinture;
  } else spec.robe.couleur = couleur(vetement, COULEURS, spec.robe.couleur);
  if (spec.ceinture && spec.ceinture.type === "bande" && spec.coiffe && spec.coiffe.type === "voile")
    spec.ceinture = { type: "bande", couleur: spec.coiffe.couleur, rect: [-60, -110, 120, 12] };
  if (tout.includes("ailes")) {
    const ca = couleur(tout.slice(tout.indexOf("ailes")), COULEURS, WHITE);
    spec.ailes = { couleur: ca, contour: ca[0] + ca[1] + ca[2] < 1.5 ? [0.16, 0.14, 0.17] : [0.86, 0.78, 0.62] };
  }
  // visage dans l'ombre (Satan) : ni lueur, ni cheveux, ni ceinture dorée
  if (/(^|[^a-z])ombre($|[^a-z])/.test(tout)) { // le mot « ombre » seul, pas « sombre »
    spec.visage = "ombre"; delete spec.lueur; delete spec.cheveux; delete spec.ceinture; delete spec.mains_jointes_si;
  }
  if (tout.includes("baton") || tout.includes("houlette")) spec.baton = true;
  for (const [mots, objet] of [[["rouleau", "parchemin"], "rouleau"], [["harpe", "lyre"], "harpe"],
    [["lampe"], "lampe"], [["coffret", "cadeau", "offrande"], "coffret"]]) {
    if (mots.some((m) => tout.replace(/echarpe/g, "").includes(m))) { spec.objet = objet; break; } // « écharpe » n'est pas une harpe
  }
  return spec;
}

// Version du générateur : un personnage gardé dans le téléphone avec une version plus ancienne est refait.
export const GENERATEUR = 6;

// ---------- chargement ----------
// 1) personnages/<id>.json publiés avec l'appli ; 2) personnages déjà créés sur ce téléphone ;
// 3) sinon fabriqué depuis la ligne PERSO et gardé sur ce téléphone.
const MEMOIRE = "etude-biblique:personnages";

function locaux() {
  try { return JSON.parse(localStorage.getItem(MEMOIRE) || "{}"); } catch { return {}; }
}

export async function obtenir(perso) {
  for (const base of ["personnages/", "../personnages/"]) {
    try {
      const r = await fetch(`${base}${encodeURIComponent(perso.id)}.json`);
      if (r.ok) return { spec: await r.json(), neuf: false };
    } catch {}
  }
  const l = locaux();
  if (l[perso.id] && l[perso.id].generateur === GENERATEUR) return { spec: l[perso.id], neuf: false };
  const spec = depuisDescription(perso);
  l[perso.id] = spec;
  try { localStorage.setItem(MEMOIRE, JSON.stringify(l)); } catch {}
  return { spec, neuf: true };
}
