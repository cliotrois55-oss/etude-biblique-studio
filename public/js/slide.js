// Dessin d'une slide de carrousel 1080×1350 (charte : section 5 du cahier des charges).
// Référence visuelle : exemples/luc1_slides/.

export const W = 1080;
export const H = 1350;

export const COULEURS = {
  fond: "#F7F3EE",
  cadre: "#D6CBBF",
  texte: "#5C4033",
  secondaire: "#8C7B6B",
};

const SERIF = "EB DejaVu Serif";
const SANS = "EB DejaVu Sans";

// Toutes les positions sont des lignes de base (px), calées sur exemples/luc1_slides/.
export const L = {
  cadre: { x: 55, y: 55, w: 970, h: 1241, r: 8, lw: 2 },
  croix: { y: 117.4, size: 35 },
  etiquette: { y: 186.2, size: 21, espacement: 0 },
  // Titre centré autour de y = milieu ; la dernière slide (« À méditer ») a un titre plus grand.
  titre: { milieu: 314.6, size: 52, interligne: 72, largeur: 800 },
  titreFinal: { size: 57, interligne: 72, decalage: 1.5 },
  trait1: { y: 431, w: 300, lw: 2 },
  langueFR: { y: 492.2, size: 18 },
  fr: { y: 558.8, size: 30, interligne: 43.2, largeur: 820 },
  trait2: { yMin: 731, apres: 52.6, w: 180, lw: 2 },
  langueEN: { apres: 55.8, size: 18 },
  en: { apres: 120.1, size: 28, interligne: 42, largeur: 820 },
  ref: { y: 1196.6, size: 20 },
  zone: { largeur: 900, marge: 42 },          // limites pour l'alerte de débordement
  partage: { size: 22, interligne: 30, largeur: 760, padding: 22 },
  arobase: { x: 85, size: 15 },
  numero: { y: 1291.6, size: 16 },
};

// ---------- typographie ----------
const NBSP = " "; // espace insécable : « : », « ? » et les guillemets ne partent pas seuls à la ligne

export function typoFR(s) {
  return s
    .replace(/'/g, "’")
    .replace(/ +([:;!?»])/g, NBSP + "$1")
    .replace(/« +/g, "«" + NBSP)
    .replace(/\.\.\./g, "…");
}

export function typoEN(s) {
  let open = true;
  return s
    .replace(/'/g, "’")
    .replace(/"/g, () => ((open = !open) ? "”" : "“"))
    .replace(/\.\.\./g, "…");
}

export function typoRef(s) {
  return s.replace(/(\d)\s*-\s*(\d)/g, "$1–$2").replace(/'/g, "’");
}

// ---------- mise en page du texte ----------
function font(ctx, fam, size, { bold = false, italic = false } = {}) {
  ctx.font = `${italic ? "italic " : ""}${bold ? "bold " : ""}${size}px "${fam}"`;
}

function largeur(ctx, t) {
  return ctx.measureText(t).width;
}

// Coupe glouton : les espaces insécables ne coupent pas.
export function couper(ctx, texte, max) {
  const mots = texte.split(" ");
  const lignes = [];
  let cur = "";
  for (const m of mots) {
    const essai = cur ? cur + " " + m : m;
    if (cur && largeur(ctx, essai) > max) { lignes.push(cur); cur = m; }
    else cur = essai;
  }
  if (cur) lignes.push(cur);
  return lignes;
}

// Petits mots devant lesquels on aime couper un titre (« Connaître Dieu / et lui faire confiance »).
const CHARNIERES = new Set(["et", "ou", "mais", "qui", "que", "qu’il", "qu’elle", "à", "au", "aux", "de", "du", "des",
  "pour", "dans", "avec", "sans", "sur", "par", "en", "ni", "car", "comme", "quand", "si", "parce", "lorsque", "où"]);

// Titre : on coupe d'abord après une phrase (« Deux annonces. / Deux réactions. »),
// sinon devant un petit mot de liaison, sinon au plus équilibré.
export function couperTitre(ctx, texte, max) {
  if (largeur(ctx, texte) <= max && !/[.…!?]\s+\S/.test(texte)) return [texte];
  const mots = texte.split(" ");
  let meilleur = null;
  for (let i = 1; i < mots.length; i++) {
    const a = mots.slice(0, i).join(" ");
    const b = mots.slice(i).join(" ");
    const wa = largeur(ctx, a), wb = largeur(ctx, b);
    if (wa > max || wb > max) continue;
    let score = Math.abs(wa - wb);
    if (/[.…!?]$/.test(a)) score -= 2000;
    else if (/[,;:]$/.test(a)) score -= 1000;
    else if (CHARNIERES.has(mots[i].toLowerCase())) score -= 500;
    if (!meilleur || score < meilleur.score) meilleur = { score, lignes: [a, b] };
  }
  if (meilleur) return meilleur.lignes;
  return couper(ctx, texte, max);
}

function centre(ctx, t, y, espacement = 0) {
  if (!espacement) {
    ctx.fillText(t, W / 2 - largeur(ctx, t) / 2, y);
    return;
  }
  const chars = [...t];
  const total = chars.reduce((s, c) => s + largeur(ctx, c), 0) + espacement * (chars.length - 1);
  let x = W / 2 - total / 2;
  for (const c of chars) { ctx.fillText(c, x, y); x += largeur(ctx, c) + espacement; }
}

function trait(ctx, y, w, lw) {
  ctx.strokeStyle = COULEURS.cadre;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(W / 2 - w / 2, y);
  ctx.lineTo(W / 2 + w / 2, y);
  ctx.stroke();
}

function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------- polices ----------
let policesPretes = null;
export function chargerPolices(base = "fonts/") {
  if (policesPretes) return policesPretes;
  const defs = [
    [SERIF, "DejaVuSerif.ttf", { weight: "normal", style: "normal" }],
    [SERIF, "DejaVuSerif-Bold.ttf", { weight: "bold", style: "normal" }],
    [SERIF, "DejaVuSerif-Italic.ttf", { weight: "normal", style: "italic" }],
    [SANS, "DejaVuSans.ttf", { weight: "normal", style: "normal" }],
  ];
  policesPretes = Promise.all(
    defs.map(async ([fam, fichier, desc]) => {
      const f = new FontFace(fam, `url(${base}${fichier})`, desc);
      await f.load();
      document.fonts.add(f);
    })
  );
  return policesPretes;
}

// ---------- la slide ----------
// options : { arobase: "son_pseudo", partage: "phrase de partage (dernière slide)" }
// Renvoie { debordements: [...] } : ce qui dépasse de sa zone (la slide est alors signalée en rouge).
export function dessinerSlide(ctx, slide, index, total, options = {}) {
  const debordements = [];
  ctx.save();
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = COULEURS.fond;
  ctx.fillRect(0, 0, W, H);

  const c = L.cadre;
  ctx.strokeStyle = COULEURS.cadre;
  ctx.lineWidth = c.lw;
  rrect(ctx, c.x, c.y, c.w, c.h, c.r);
  ctx.stroke();

  ctx.fillStyle = COULEURS.secondaire;
  font(ctx, SANS, L.croix.size);
  centre(ctx, "✝", L.croix.y);

  font(ctx, SANS, L.etiquette.size);
  const etiquette = typoFR(slide.etiquette || "").toUpperCase();
  if (largeur(ctx, etiquette) > L.zone.largeur) debordements.push("l'étiquette est trop longue");
  centre(ctx, etiquette, L.etiquette.y, L.etiquette.espacement);

  ctx.fillStyle = COULEURS.texte;
  const final = index === total - 1 && total > 1;
  const tSize = final ? L.titreFinal.size : L.titre.size;
  const tInter = final ? L.titreFinal.interligne : L.titre.interligne;
  font(ctx, SERIF, tSize, { bold: true });
  const lignesTitre = couperTitre(ctx, typoFR(slide.titre), L.titre.largeur);
  if (lignesTitre.length > 2) debordements.push(`le titre fait ${lignesTitre.length} lignes au lieu de 2`);
  // 1 ou 2 lignes : centré sur le milieu ; au-delà, le reste de la slide descend.
  let y = L.titre.milieu + (final ? L.titreFinal.decalage : 0) - (Math.min(lignesTitre.length, 2) - 1) * tInter / 2;
  for (const l of lignesTitre) { centre(ctx, l, y); y += tInter; }
  const decal = Math.max(0, lignesTitre.length - 2) * tInter;

  trait(ctx, L.trait1.y + decal, L.trait1.w, L.trait1.lw);

  ctx.fillStyle = COULEURS.secondaire;
  font(ctx, SANS, L.langueFR.size);
  centre(ctx, "FRANÇAIS", L.langueFR.y + decal);

  ctx.fillStyle = COULEURS.texte;
  font(ctx, SERIF, L.fr.size);
  y = L.fr.y + decal;
  const lignesFR = couper(ctx, typoFR(slide.fr), L.fr.largeur);
  for (const l of lignesFR) { centre(ctx, l, y); y += L.fr.interligne; }
  const derniereFR = y - L.fr.interligne;

  const yTrait2 = Math.max(L.trait2.yMin + decal, Math.round(derniereFR + L.trait2.apres));
  trait(ctx, yTrait2, L.trait2.w, L.trait2.lw);

  ctx.fillStyle = COULEURS.secondaire;
  font(ctx, SANS, L.langueEN.size);
  centre(ctx, "ENGLISH", yTrait2 + L.langueEN.apres);

  ctx.fillStyle = COULEURS.texte;
  font(ctx, SERIF, L.en.size, { italic: true });
  y = yTrait2 + L.en.apres;
  for (const l of couper(ctx, typoEN(slide.en), L.en.largeur)) { centre(ctx, l, y); y += L.en.interligne; }
  const finEN = y - L.en.interligne + 9; // bas des lettres de la dernière ligne anglaise

  // phrase de partage (dernière slide) : pastille brune, comme le bouton du Reel
  let limite = L.ref.y - L.zone.marge;
  if (final && options.partage) {
    font(ctx, SANS, L.partage.size);
    const lignes = couper(ctx, typoFR(options.partage), L.partage.largeur - 2 * L.partage.padding).slice(0, 3);
    const h = lignes.length * L.partage.interligne + 2 * L.partage.padding - 8;
    const larg = Math.max(...lignes.map((l) => largeur(ctx, l))) + 2 * L.partage.padding;
    const haut = limite - h;
    if (haut < finEN + 30) debordements.push("la phrase de partage n'a pas la place (raccourcis le texte de la slide ou la phrase)");
    ctx.fillStyle = COULEURS.texte;
    rrect(ctx, W / 2 - larg / 2, haut, larg, h, Math.min(h / 2, 30));
    ctx.fill();
    ctx.fillStyle = COULEURS.fond;
    lignes.forEach((l, i) => centre(ctx, l, haut + L.partage.padding + 18 + i * L.partage.interligne));
    limite = haut - 30;
  }
  if (finEN > limite) {
    const n = Math.ceil((finEN - limite) / L.en.interligne);
    debordements.push(`le texte est trop long, il y a environ ${n} ligne${n > 1 ? "s" : ""} de trop (raccourcis le français ou l'anglais)`);
  }

  ctx.fillStyle = COULEURS.secondaire;
  if (slide.ref) {
    font(ctx, SANS, L.ref.size);
    const ref = typoRef(slide.ref);
    if (largeur(ctx, ref) > L.zone.largeur) debordements.push("la référence est trop longue");
    centre(ctx, ref, L.ref.y);
  }
  font(ctx, SERIF, L.numero.size);
  const n = (k) => String(k).padStart(2, "0");
  centre(ctx, `${n(index + 1)} / ${n(total)}`, L.numero.y);
  if (options.arobase) {
    const a = "@" + options.arobase.replace(/^@+/, "");
    font(ctx, SANS, L.arobase.size);
    ctx.fillText(a, L.arobase.x, L.numero.y);
  }
  ctx.restore();
  return { debordements };
}

export function slideCanvas(slide, index, total, options = {}) {
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  cv.debordements = dessinerSlide(cv.getContext("2d"), slide, index, total, options).debordements;
  return cv;
}
