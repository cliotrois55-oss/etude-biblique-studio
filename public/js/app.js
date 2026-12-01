import { parseBloc, BlocError } from "./bloc.js";
import { chargerPolices, slideCanvas } from "./slide.js";
import { creerZip } from "./zip.js";
import { creerReel } from "./reel/reel.js";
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

async function creer(texte) {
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
  const apercu = $("apercu");
  apercu.innerHTML = "";
  const base = slug(etude.livre);
  const n = etude.slides.length;
  const fichiers = [];
  for (let i = 0; i < n; i++) {
    const cv = slideCanvas(etude.slides[i], i, n);
    const nom = `${base}_slide_${String(i + 1).padStart(2, "0")}.png`;
    const blob = await enBlob(cv);
    fichiers.push({ nom, blob });
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-label", `Enregistrer la slide ${i + 1}`);
    b.append(cv);
    b.addEventListener("click", () => enregistrer([fichiers[i]]));
    apercu.append(b);
  }
  etat = { etude, fichiers };
  try { localStorage.setItem(MEMOIRE, texte); } catch {}
  $("titre-resultat").textContent = `Ton carrousel ${etude.livre ? "· " + etude.livre : ""} (${n} slides)`;
  $("etape-resultat").hidden = false;
  $("etape-reel").hidden = false;
  $("btn-recommencer").hidden = false;
  reinitialiserReel();
  $("etape-resultat").scrollIntoView({ behavior: "smooth", block: "start" });
}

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
      return;
    } catch (e) {
      if (e.name === "AbortError") return; // elle a fermé la fenêtre : rien à dire
    }
  }
  if (liste.length === 1) telecharger(liste[0].blob, liste[0].nom);
  else {
    const octets = await Promise.all(liste.map(async (f) => ({ nom: f.nom, octets: new Uint8Array(await f.blob.arrayBuffer()) })));
    telecharger(creerZip(octets), `${slug(etat.etude.livre)}_carrousel.zip`);
  }
  message(liste.length === 1 ? "Image téléchargée ✓" : "Images téléchargées (fichier .zip) ✓");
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
$("btn-enregistrer").addEventListener("click", () => etat && enregistrer(etat.fichiers));
$("btn-legende").addEventListener("click", () => etat && copierLegende());
$("btn-recommencer").addEventListener("click", () => {
  $("etape-resultat").hidden = true;
  $("etape-reel").hidden = true;
  $("btn-recommencer").hidden = true;
  $("bloc").value = "";
  afficherErreur("");
  window.scrollTo({ top: 0, behavior: "smooth" });
});

// ---------- Reel ----------
const CLE = "etude-biblique:cle-elevenlabs";
const VOIX = "etude-biblique:voix";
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
  return defaut;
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

$("btn-reel").addEventListener("click", async () => {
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
    const r = await creerReel(etat.etude, { cle, voiceId, contexteAudio }, (t, f) => {
      if (t !== derniere.texte || Math.abs((f || 0) - derniere.f) >= 0.01) derniere = { t: performance.now(), texte: t, f: f || 0 };
      $("reel-etape").textContent = t;
      $("reel-barre").style.width = `${Math.round((f || 0) * 100)}%`;
    }, (m) => avertissements.push(m));
    clearInterval(garde);
    texte("reel-erreur", "");
    const ext = r.blob.type.includes("mp4") ? "mp4" : "webm";
    const nom = `${new Date().toISOString().slice(0, 10)}_${slug(etat.etude.livre)}.${ext}`;
    reel = { blob: r.blob, nom, url: URL.createObjectURL(r.blob) };
    $("reel-video").src = reel.url;
    $("reel-video").addEventListener("loadedmetadata", () => { $("reel-video").currentTime = 2; }, { once: true });
    $("reel-progres").hidden = true;
    $("btn-reel").hidden = true;
    $("reel-resultat").hidden = false;
    const notes = [`Reel prêt ✓ (${Math.round(r.total)} s)`];
    if (r.nouveaux.length) notes.push(`Nouveau personnage dessiné : ${r.nouveaux.join(", ")}.`);
    notes.push(...avertissements);
    texte("reel-message", notes.join(" "));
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
});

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

// Reprend le dernier carrousel si on rouvre l'appli.
try {
  const dernier = localStorage.getItem(MEMOIRE);
  if (dernier) { $("bloc").value = dernier; creer(dernier); }
} catch {}

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
