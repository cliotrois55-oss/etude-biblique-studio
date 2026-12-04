import { parseBloc, BlocError, versBloc } from "./bloc.js";
import { chargerPolices, slideCanvas, typoFR } from "./slide.js";
import { creerZip } from "./zip.js";
import { creerReel, creerReelVerset } from "./reel/reel.js";
import { storyCouverture, storySondage, fondEcran, couvertureCarrousel, couvertureReel } from "./formats.js";
import { obtenir, dessiner as dessinerPerso } from "./reel/personnages.js";
import { Cairo } from "./reel/cairo.js";
import { chargerDecors, trouverDecor, dessinerDecor, dessinerDevant } from "./reel/decors.js";
import { listeVoix, VoixError } from "./reel/audio.js";
import { diagnostic } from "./reel/video.js";

const $ = (id) => document.getElementById(id);
const MEMOIRE = "etude-biblique:dernier-bloc";

let etat = null; // { etude, fichiers: [{ nom, blob }] }

function slug(s) {
  return (s || "etude")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 30) || "etude";
}

function afficherErreur(msg) {
  const e = $("erreur");
  e.textContent = msg;
  e.hidden = !msg;
  if (msg) e.scrollIntoView({ behavior: "smooth", block: "center" });
}

function message(msg) {
  const m = $("message");
  m.textContent = msg;
  m.hidden = !msg;
}

const enBlob = (cv) => new Promise((ok) => cv.toBlob(ok, "image/png"));

// ---------- le chemin : en-tête au nom de l'étude, étoiles qui s'allument ----------
const HERO = { titre: "Quelle étude aujourd’hui\u202f?", sous: "Colle le texte de ChatGPT : l’appli prépare le carrousel, le Reel et les Stories." };
function faite(id, oui = true) { $(id).classList.toggle("faite", oui); }
function enTete(etude) {
  if (!etude) { $("hero-titre").textContent = HERO.titre; $("hero-sous").textContent = HERO.sous; return; }
  $("hero-titre").textContent = typoFR(etude.slides[0].titre);
  const n = etude.slides.length;
  $("hero-sous").textContent = `${etude.livre ? etude.livre + " : " : ""}${n} slides à vérifier, puis le Reel et les Stories.`;
}

const ARO = "etude-biblique:arobase";
const arobase = () => { try { return localStorage.getItem(ARO) || ""; } catch { return ""; } };

let generationCreer = 0;
async function creer(texte) {
  const moi = ++generationCreer; // seul le dernier texte collé compte
  afficherErreur("");
  message("");
  let etude;
  try {
    etude = parseBloc(texte);
  } catch (e) {
    afficherErreur(e instanceof BlocError ? e.message : "Ce texte n'a pas pu être lu. Vérifie que tu as copié toute la réponse de ChatGPT.");
    return;
  }
  try {
    await chargerPolices("fonts/");
  } catch {
    afficherErreur("Les polices n'ont pas pu se charger. Vérifie ta connexion internet puis réessaie.");
    return;
  }
  if (moi !== generationCreer) return;
  etat = { etude, fichiers: [] };
  enTete(etude);
  ["etape-resultat", "etape-reel", "etape-plus"].forEach((id) => faite(id, false));
  faite("etape-coller");
  await rendreCarrousel();
  try { localStorage.setItem(MEMOIRE, texte); } catch {}
  $("etape-resultat").hidden = false;
  $("etape-reel").hidden = false;
  $("etape-plus").hidden = false;
  $("btn-recommencer").hidden = false;
  reinitialiserReel();
  await rendreFormats();
  $("etape-resultat").scrollIntoView({ behavior: "smooth", block: "start" });
}

// Personnages de toutes les slides (catalogue, téléphone, ou dessinés depuis le bloc).
async function specsEtude(etude) {
  const descriptions = Object.fromEntries(etude.personnages.map((p) => [p.id, p]));
  const specs = {};
  for (const id of new Set(etude.slides.flatMap((s) => s.persos.map((p) => p.id))))
    specs[id] = (await obtenir(descriptions[id] || { id, nom: id, type: "homme" })).spec;
  return specs;
}
const COUV = "etude-biblique:couverture";
const avecCouverture = () => { try { return localStorage.getItem(COUV) !== "non"; } catch { return true; } };

// Dessine toutes les slides, signale en rouge celles qui débordent.
let generationCarrousel = 0;
async function rendreCarrousel() {
  const { etude } = etat;
  const moi = ++generationCarrousel;
  const apercu = document.createDocumentFragment();
  const base = slug(etude.livre);
  const n = etude.slides.length;
  const fichiers = [];
  const alertes = [];
  if (avecCouverture()) {
    // couverture illustrée : première image du carrousel, celle de la grille du profil
    const cv = couvertureCarrousel(etude, await specsEtude(etude), { arobase: arobase(), decors: await chargerDecors() });
    const f = { nom: `${base}_slide_00_couverture.png`, blob: await enBlob(cv) };
    fichiers.push(f);
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-label", "Couverture illustrée : l’enregistrer seule");
    b.append(cv);
    b.addEventListener("click", () => enregistrer([f]));
    apercu.append(b);
  }
  for (let i = 0; i < n; i++) {
    const cv = slideCanvas(etude.slides[i], i, n, { arobase: arobase(), partage: etude.partage });
    const nom = `${base}_slide_${String(i + 1).padStart(2, "0")}.png`;
    fichiers.push({ nom, blob: await enBlob(cv) });
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-label", `Slide ${i + 1} : corriger ou enregistrer`);
    if (cv.debordements.length) {
      b.classList.add("alerte");
      cv.debordements.forEach((d) => alertes.push(`Slide ${i + 1} : ${d}.`));
    }
    b.append(cv);
    b.addEventListener("click", () => ouvrirEditeur(i));
    apercu.append(b);
  }
  if (moi !== generationCarrousel) return; // un rendu plus récent a été demandé entre-temps
  $("apercu").replaceChildren(apercu);
  etat.fichiers = fichiers;
  $("titre-resultat").textContent = `Le carrousel, ${n} slide${n > 1 ? "s" : ""}${avecCouverture() ? " et sa couverture" : ""}`;
  const a = $("alertes");
  a.innerHTML = "";
  a.hidden = !alertes.length;
  if (alertes.length) {
    const t = document.createElement("strong");
    t.textContent = "⚠️ Du texte dépasse (slides en rouge). Touche la slide pour raccourcir :";
    a.append(t);
    for (const m of alertes) { const p = document.createElement("div"); p.textContent = m; a.append(p); }
  }
}

// ---------- correction sur la slide ----------
const CHAMPS = ["etiquette", "titre", "fr", "en", "ref", "voix"];
let slideEditee = -1;

async function ouvrirEditeur(i) {
  slideEditee = i;
  const s = etat.etude.slides[i];
  const decors = await chargerDecors();
  const sel = $("ed-lieu");
  if (sel.options.length <= 1)
    for (const [id, d] of Object.entries(decors)) sel.append(Object.assign(document.createElement("option"), { value: id, textContent: d.nom }));
  sel.value = trouverDecor(decors, s.lieu) || "";
  $("editeur-titre").textContent = `Slide ${i + 1}`;
  for (const k of CHAMPS) $(`ed-${k}`).value = s[k] || "";
  const pt = $("ed-partage-bloc");
  pt.hidden = i !== etat.etude.slides.length - 1;
  $("ed-partage").value = etat.etude.partage || "";
  $("editeur").showModal();
}

$("ed-valider").addEventListener("click", async (e) => {
  e.preventDefault();
  const s = etat.etude.slides[slideEditee];
  for (const k of CHAMPS) s[k] = $(`ed-${k}`).value.replace(/\s*\n\s*/g, " ").trim();
  s.lieu = $("ed-lieu").value;
  if (slideEditee === etat.etude.slides.length - 1) etat.etude.partage = $("ed-partage").value.trim();
  if (!s.titre || !s.fr || !s.en) { $("ed-message").textContent = "Le titre, le français et l'anglais ne peuvent pas être vides."; return; }
  $("ed-message").textContent = "";
  $("editeur").close();
  try { localStorage.setItem(MEMOIRE, versBloc(etat.etude)); } catch {}
  await rendreCarrousel();
  reinitialiserReel();
  await rendreFormats();
  message(`Slide ${slideEditee + 1} corrigée ✓`);
});
$("ed-image").addEventListener("click", (e) => { e.preventDefault(); $("editeur").close(); enregistrer([etat.fichiers[slideEditee + (avecCouverture() ? 1 : 0)]]); });
$("ed-fermer").addEventListener("click", (e) => { e.preventDefault(); $("editeur").close(); });

// ---------- consigne ChatGPT ----------
$("btn-consigne").addEventListener("click", async () => {
  let texte = "";
  for (const u of ["consigne-chatgpt.md", "../prompts/consigne-chatgpt.md"]) {
    try { const r = await fetch(u); if (r.ok) { texte = await r.text(); break; } } catch {}
  }
  texte = texte.replace(/^#.*\n+/, "").replace(/^<!--.*-->\n/gm, "").trim();
  if (!texte) { afficherErreur("La consigne n'a pas pu être chargée. Vérifie ta connexion internet."); return; }
  try {
    await navigator.clipboard.writeText(texte);
    $("consigne-message").textContent = "Consigne copiée ✓ Colle-la dans les instructions de ton Projet ChatGPT « Étude biblique ».";
  } catch {
    $("bloc").value = texte; $("saisie").open = true;
    $("consigne-message").textContent = "Copie automatique impossible : la consigne est dans la zone de texte, copie-la à la main.";
  }
  $("consigne-message").hidden = false;
});

// ---------- réglage du @ ----------
$("couverture").checked = avecCouverture();
$("couverture").addEventListener("change", async () => {
  try { localStorage.setItem(COUV, $("couverture").checked ? "oui" : "non"); } catch {}
  if (etat) await rendreCarrousel();
});

$("arobase").value = arobase();
$("arobase").addEventListener("change", async () => {
  try { localStorage.setItem(ARO, $("arobase").value.trim().replace(/^@+/, "")); } catch {}
  if (etat) { await rendreCarrousel(); await rendreFormats(); }
});

function telecharger(blob, nom) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nom;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

async function enregistrer(liste) {
  message("");
  const files = liste.map((f) => new File([f.blob], f.nom, { type: "image/png" }));
  // Sur téléphone : la feuille de partage permet « Enregistrer les images » dans Photos, ou d'ouvrir Instagram.
  if (navigator.canShare && navigator.canShare({ files })) {
    try {
      await navigator.share({ files });
      message("C'est fait ✓");
      return true;
    } catch (e) {
      if (e.name === "AbortError") return false; // elle a fermé la fenêtre : rien à dire
    }
  }
  if (liste.length === 1) telecharger(liste[0].blob, liste[0].nom);
  else {
    const octets = await Promise.all(liste.map(async (f) => ({ nom: f.nom, octets: new Uint8Array(await f.blob.arrayBuffer()) })));
    telecharger(creerZip(octets), `${slug(etat.etude.livre)}_carrousel.zip`);
  }
  message(liste.length === 1 ? "Image téléchargée ✓" : "Images téléchargées (fichier .zip) ✓");
  return true;
}

async function copierLegende() {
  const { legende, hashtags } = etat.etude;
  const texte = [legende, hashtags].filter(Boolean).join("\n\n");
  if (!texte) { message("Le bloc ne contient pas de légende."); return; }
  try {
    await navigator.clipboard.writeText(texte);
    message("Légende copiée ✓ Tu peux la coller dans Instagram.");
  } catch {
    $("bloc").value = texte;
    $("saisie").open = true;
    message("Je n'ai pas pu copier automatiquement : la légende est dans la zone de texte en haut.");
  }
}

$("btn-coller").addEventListener("click", async () => {
  try {
    const texte = await navigator.clipboard.readText();
    $("bloc").value = texte;
    await creer(texte);
  } catch {
    $("saisie").open = true;
    $("bloc").focus();
    afficherErreur("Ton téléphone n'a pas autorisé le collage automatique. Appuie longuement dans la zone de texte, choisis « Coller », puis « Créer le carrousel ».");
  }
});
$("btn-creer").addEventListener("click", () => creer($("bloc").value));
$("bloc").addEventListener("paste", () => setTimeout(() => creer($("bloc").value), 0));
$("btn-enregistrer").addEventListener("click", async () => { if (etat && await enregistrer(etat.fichiers)) faite("etape-resultat"); });
$("btn-legende").addEventListener("click", () => etat && copierLegende());
$("btn-recommencer").addEventListener("click", () => {
  enTete(null);
  ["etape-coller", "etape-resultat", "etape-reel", "etape-plus"].forEach((id) => faite(id, false));
  $("etape-resultat").hidden = true;
  $("etape-plus").hidden = true;
  $("etape-reel").hidden = true;
  $("btn-recommencer").hidden = true;
  $("bloc").value = "";
  afficherErreur("");
  window.scrollTo({ top: 0, behavior: "smooth" });
});

// ---------- Reel ----------
const CLE = "etude-biblique:cle-elevenlabs";
const VOIX = "etude-biblique:voix";
const VOIX_HOMME = "etude-biblique:voix-homme"; // "" = choix par défaut, "aucune" = tout par la narratrice
const BRIAN = "nPczCjzI2devNBz1zQrb"; // voix d'homme fournie par ElevenLabs (grave et posée), utilisable en gratuit
let reel = null; // { blob, nom, url }
const lire = (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } };
const ecrire = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

function texte(id, msg) { const e = $(id); e.textContent = msg || ""; e.hidden = !msg; }

function reinitialiserReel() {
  if (reel) URL.revokeObjectURL(reel.url);
  reel = null;
  $("reel-resultat").hidden = true;
  $("reel-progres").hidden = true;
  texte("reel-erreur", "");
  $("btn-reel").hidden = false;
  $("btn-reel").disabled = false;
}

function remplirVoix(voix, choisie) {
  const sel = $("voix");
  sel.innerHTML = "";
  for (const v of voix) {
    const o = document.createElement("option");
    o.value = v.id;
    o.textContent = v.nom + (v.payante ? " — forfait payant" : "");
    sel.append(o);
  }
  const defaut = voix.find((v) => v.id === choisie) || voix.find((v) => !v.payante) || voix[0];
  if (defaut) { sel.value = defaut.id; ecrire(VOIX, defaut.id); }
  sel.hidden = $("voix-label").hidden = false;
  remplirVoixHomme(voix);
  return defaut;
}

// Voix des paroles d'hommes : celle choisie, sinon une voix du compte dont le nom contient « homme », sinon Brian.
function voixHommeParDefaut(voix) {
  return (voix.find((v) => /homme/i.test(v.nom)) || voix.find((v) => v.id === BRIAN) || {}).id || "aucune";
}
function remplirVoixHomme(voix) {
  const sel = $("voix-homme");
  sel.innerHTML = "";
  const aucune = document.createElement("option");
  aucune.value = "aucune"; aucune.textContent = "Aucune : tout est lu par la voix des Reels";
  sel.append(aucune);
  for (const v of voix) {
    const o = document.createElement("option");
    o.value = v.id; o.textContent = v.nom + (v.payante ? " — forfait payant" : "");
    sel.append(o);
  }
  const choisie = lire(VOIX_HOMME);
  sel.value = choisie && [...sel.options].some((o) => o.value === choisie) ? choisie : voixHommeParDefaut(voix);
  ecrire(VOIX_HOMME, sel.value);
  sel.hidden = $("voix-homme-label").hidden = false;
}

async function verifierCle() {
  const cle = $("cle").value.trim();
  if (!cle) { texte("reglages-message", "Colle d'abord ta clé ElevenLabs."); return null; }
  ecrire(CLE, cle);
  texte("reglages-message", "Vérification…");
  try {
    const v = remplirVoix(await listeVoix(cle), lire(VOIX));
    texte("reglages-message", v ? `Clé valide ✓ Voix choisie : ${v.nom}` : "Clé valide, mais aucune voix dans ton compte ElevenLabs.");
    return v;
  } catch (e) {
    texte("reglages-message", e instanceof VoixError ? e.message : "Vérification impossible. Réessaie.");
    return null;
  }
}

$("cle").value = lire(CLE);
$("btn-voix").addEventListener("click", verifierCle);
$("voix").addEventListener("change", () => ecrire(VOIX, $("voix").value));
$("voix-homme").addEventListener("change", () => ecrire(VOIX_HOMME, $("voix-homme").value));

$("btn-reel").addEventListener("click", () => lancerReel("complet"));
$("btn-reel-verset").addEventListener("click", () => {
  $("etape-reel").scrollIntoView({ behavior: "smooth", block: "start" });
  lancerReel("verset");
});

// type : "complet" (le Reel de l'étude) ou "verset" (Reel court du verset)
async function lancerReel(type) {
  if (!etat) return;
  // Sur iPhone, le son n'est autorisé que s'il est démarré pendant l'appui : on le prépare tout de suite.
  let contexteAudio = null;
  try { contexteAudio = new (window.AudioContext || window.webkitAudioContext)(); contexteAudio.resume(); } catch {}
  texte("reel-erreur", "");
  const cle = lire(CLE);
  const fermerSon = () => { try { contexteAudio?.close(); } catch {} };
  if (!cle) {
    fermerSon();
    $("reglages").open = true;
    $("cle").focus();
    texte("reel-erreur", "Pour les voix, ajoute d'abord ta clé ElevenLabs dans « Réglages des voix » ci-dessous.");
    return;
  }
  let voiceId = lire(VOIX);
  if (!voiceId) { const v = await verifierCle(); if (!v) { fermerSon(); $("reglages").open = true; return; } voiceId = v.id; }
  // réglage jamais ouvert depuis l'arrivée des voix d'hommes : Brian par défaut (voix fournie à tous les comptes)
  let voiceIdHomme = lire(VOIX_HOMME) || BRIAN;
  if (voiceIdHomme === "aucune") voiceIdHomme = null;

  $("btn-reel").disabled = true;
  $("reel-progres").hidden = false;
  const avertissements = [];
  let verrou = null;
  try { verrou = await navigator.wakeLock?.request("screen"); } catch {}
  // chien de garde : si rien n'avance pendant 60 s, on le dit au lieu de laisser la barre figée
  let derniere = { t: performance.now(), texte: "", f: 0 };
  const garde = setInterval(async () => {
    if (performance.now() - derniere.t < 60000) return;
    clearInterval(garde);
    texte("reel-erreur", `La fabrication semble bloquée à l'étape « ${derniere.texte} » (${Math.round(derniere.f * 100)} %). ` +
      `Ferme complètement l'appli, rouvre-la et réessaie. Si ça recommence, envoie ce message : [${await diagnostic()}]`);
    $("btn-reel").disabled = false;
  }, 5000);
  try {
    const fabriquer = type === "verset" ? creerReelVerset : creerReel;
    const r = await fabriquer(etat.etude, { cle, voiceId, voiceIdHomme, contexteAudio }, (t, f) => {
      if (t !== derniere.texte || Math.abs((f || 0) - derniere.f) >= 0.01) derniere = { t: performance.now(), texte: t, f: f || 0 };
      $("reel-etape").textContent = t;
      $("reel-barre").style.width = `${Math.round((f || 0) * 100)}%`;
    }, (m) => avertissements.push(m));
    clearInterval(garde);
    texte("reel-erreur", "");
    const ext = r.blob.type.includes("mp4") ? "mp4" : "webm";
    const nom = `${new Date().toISOString().slice(0, 10)}_${slug(etat.etude.livre)}${type === "verset" ? "_verset" : ""}.${ext}`;
    reel = { blob: r.blob, nom, url: URL.createObjectURL(r.blob) };
    $("reel-video").src = reel.url;
    $("reel-video").addEventListener("loadedmetadata", () => { $("reel-video").currentTime = 2; }, { once: true });
    $("reel-progres").hidden = true;
    $("btn-reel").hidden = true;
    $("reel-resultat").hidden = false;
    const notes = [`${type === "verset" ? "Reel verset" : "Reel"} prêt ✓ (${Math.round(r.total)} s)`];
    if (r.voixGardees) notes.push(r.voixGardees === r.voixTotal
      ? "Toutes les voix étaient déjà prêtes : aucun crédit ElevenLabs dépensé."
      : `${r.voixGardees} voix sur ${r.voixTotal} étaient déjà prêtes : crédits économisés.`);
    if (r.nouveaux.length) notes.push(`Nouveau personnage dessiné : ${r.nouveaux.join(", ")}.`);
    notes.push(...avertissements);
    texte("reel-message", notes.join(" "));
    faite(type === "verset" ? "etape-plus" : "etape-reel");
    $("reel-resultat").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (e) {
    console.error(e);
    clearInterval(garde);
    $("reel-progres").hidden = true;
    $("btn-reel").disabled = false;
    texte("reel-erreur", e instanceof VoixError ? e.message
      : `La vidéo n'a pas pu être fabriquée. Réessaie ; si ça recommence, envoie ce message à la personne qui s'occupe de l'appli : ${e.message || e} [${await diagnostic()}]`);
  } finally {
    try { await verrou?.release(); } catch {}
    try { if (contexteAudio && contexteAudio.state !== "closed") contexteAudio.close(); } catch {}
  }
}

$("btn-reel-enregistrer").addEventListener("click", async () => {
  if (!reel) return;
  const fichier = new File([reel.blob], reel.nom, { type: reel.blob.type });
  if (navigator.canShare && navigator.canShare({ files: [fichier] })) {
    try { await navigator.share({ files: [fichier] }); texte("reel-message", "C'est fait ✓"); return; }
    catch (e) { if (e.name === "AbortError") return; }
  }
  telecharger(reel.blob, reel.nom);
  texte("reel-message", "Vidéo téléchargée ✓");
});

// ---------- autres publications : Story couverture, Story sondage, fond d'écran ----------
let formats = [];
let generationFormats = 0;
async function rendreFormats() {
  const { etude } = etat;
  const moi = ++generationFormats;
  const specs = await specsEtude(etude);
  const o = { arobase: arobase(), decors: await chargerDecors() };
  const base = slug(etude.livre);
  const liste = [
    [couvertureReel(etude, specs, o), `${base}_reel_couverture.png`, "Couverture du Reel"],
    [storyCouverture(etude, specs, o), `${base}_story_couverture.png`, "Story couverture"],
    [storySondage(etude, specs, o), `${base}_story_sondage.png`, "Story sondage"],
    [fondEcran(etude, specs, o), `${base}_fond_ecran.png`, "Fond d'écran du verset"],
  ];
  const zone = document.createDocumentFragment();
  const nouveaux = [];
  for (const [cv, nom, titre] of liste) {
    const f = { nom, blob: await enBlob(cv) };
    nouveaux.push(f);
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-label", `Enregistrer : ${titre}`);
    b.append(cv);
    b.addEventListener("click", () => enregistrer([f]));
    zone.append(b);
  }
  if (moi !== generationFormats) return;
  $("formats").replaceChildren(zone);
  formats = nouveaux;
}
$("btn-formats").addEventListener("click", async () => { if (formats.length && await enregistrer(formats)) faite("etape-plus"); });

// ---------- galerie des personnages déjà dessinés ----------
let galerieFaite = false;
$("btn-galerie").addEventListener("click", async () => {
  $("galerie").showModal();
  if (galerieFaite) return;
  const grille = $("galerie-grille");
  grille.textContent = "Chargement…";
  let index = null;
  for (const u of ["personnages/index.json", "../personnages/index.json"]) {
    try { const r = await fetch(u); if (r.ok) { index = await r.json(); break; } } catch {}
  }
  if (!index) { grille.textContent = "La liste n'a pas pu être chargée. Vérifie ta connexion internet."; return; }
  grille.textContent = "";
  const copier = async (id) => {
    try { await navigator.clipboard.writeText(id); $("galerie-message").textContent = `« ${id} » copié ✓`; }
    catch { $("galerie-message").textContent = `Identifiant : ${id}`; }
  };
  const decors = await chargerDecors();
  const zoneDecors = $("galerie-decors");
  zoneDecors.textContent = "";
  for (const [id, d] of Object.entries(decors)) {
    const cv = Object.assign(document.createElement("canvas"), { width: 360, height: 236 });
    const cc = new Cairo(cv), fen = { x: 0, y: 0, w: 360, h: 236, r: 16 };
    dessinerDecor(cc, decors, id, 1.2, fen);
    dessinerDevant(cc, decors, id, 1.2, fen);
    const b = document.createElement("button");
    b.type = "button";
    const nom = document.createElement("span"); nom.textContent = d.nom;
    const ident = document.createElement("small"); ident.textContent = id;
    b.append(cv, nom, ident);
    b.addEventListener("click", () => copier(id));
    zoneDecors.append(b);
  }
  let rubrique = "";
  for (const e of index) {
    if (e.rubrique !== rubrique) {
      rubrique = e.rubrique;
      const h = document.createElement("h3"); h.textContent = rubrique; grille.append(h);
    }
    const { spec } = await obtenir({ id: e.id, nom: e.nom });
    const cv = Object.assign(document.createElement("canvas"), { width: 200, height: 250 });
    const ctx = new Cairo(cv);
    ctx.set_source_rgb(0.969, 0.953, 0.933); ctx.paint();
    dessinerPerso(ctx, spec, 100, 236, 0.5, 1.0);
    const b = document.createElement("button");
    b.type = "button";
    const nom = document.createElement("span"); nom.textContent = e.nom;
    const id = document.createElement("small"); id.textContent = e.id;
    b.append(cv, nom, id);
    b.addEventListener("click", () => copier(e.id));
    grille.append(b);
  }
  galerieFaite = true;
});
$("galerie-fermer").addEventListener("click", () => $("galerie").close());

// Reprend le dernier carrousel si on rouvre l'appli.
try {
  const dernier = localStorage.getItem(MEMOIRE);
  if (dernier) { $("bloc").value = dernier; creer(dernier); }
} catch {}

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
