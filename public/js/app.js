import { parseBloc, BlocError } from "./bloc.js";
import { chargerPolices, slideCanvas } from "./slide.js";
import { creerZip } from "./zip.js";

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
  $("bloc").value = "";
  afficherErreur("");
  window.scrollTo({ top: 0, behavior: "smooth" });
});

// Reprend le dernier carrousel si on rouvre l'appli.
try {
  const dernier = localStorage.getItem(MEMOIRE);
  if (dernier) { $("bloc").value = dernier; creer(dernier); }
} catch {}

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
