// Bloc → Reel MP4, entièrement dans le téléphone (même procédure que reel/reel.py).
import { Cairo } from "./cairo.js";
import { obtenir } from "./personnages.js";
import { plan, slidesGardees, enveloppe, SceneVerset, appelPartage, DEBUT_VOIX } from "./scenes.js";
import { decoder, voixGardeeOuGeneree, mixer, normaliser } from "./audio.js";
import { chargerDecors } from "./decors.js";
import { fabriquerVideo } from "./video.js";

// options : { cle, voiceId } pour ElevenLabs, ou { voix: [ArrayBuffer mp3…] } déjà fournies, ou rien (sans voix)
// etape(texte, fraction) est appelée pour afficher l'avancement.
export async function creerReel(etude, options = {}, etape = () => {}, avertir = () => {}) {
  // 1. personnages (fabriqués et gardés sur le téléphone s'ils sont nouveaux)
  etape("Préparation des personnages…", 0);
  const ids = [...new Set(etude.slides.flatMap((s) => s.persos.map((p) => p.id)))];
  const descriptions = Object.fromEntries(etude.personnages.map((p) => [p.id, p]));
  const specs = {}, nouveaux = [];
  for (const id of ids) {
    const d = descriptions[id] || { id, nom: id[0].toUpperCase() + id.slice(1), type: "homme" };
    const { spec, neuf } = await obtenir(d);
    specs[id] = spec;
    if (neuf) nouveaux.push(spec.nom || id);
  }

  // 2. voix
  const gardees = slidesGardees(etude);
  const textes = gardees.map((s) => (s.voix || "").trim());
  const buffers = [];
  const aGenerer = textes.filter(Boolean).length;
  let k = 0, reutilisees = 0;
  for (const t of textes) {
    if (!t) { buffers.push(null); continue; }
    let octets;
    if (options.voix) octets = options.voix[k];
    else if (options.cle) {
      etape(`Voix ${k + 1} sur ${aGenerer}…`, k / aGenerer);
      const v = await voixGardeeOuGeneree(t, options.cle, options.voiceId);
      octets = v.octets;
      if (v.gardee) reutilisees++;
    }
    k++;
    buffers.push(octets ? await decoder(octets) : null);
  }

  // 3. plan des scènes (durée = voix + ~1 s)
  const mesure = new Cairo(Object.assign(document.createElement("canvas"), { width: 10, height: 10 }));
  const envs = buffers.map((b) => b && enveloppe(b.getChannelData(0), b.sampleRate));
  const decors = await chargerDecors();
  const { scenes, pistes, total } = plan(etude, specs, buffers.map((b) => (b ? b.duration : null)), mesure, avertir, envs, decors);

  // 4. son mixé et normalisé
  let audio = null, lufs = null;
  if (pistes.length) {
    etape("Mixage du son…", 0);
    await new Promise((r) => setTimeout(r, 0));
    const mix = mixer(pistes.map((p) => ({ buffer: buffers[p.scene], debut: p.debut })), total);
    ({ buffer: audio, lufs } = normaliser(mix));
  }

  // 5. images + encodage
  const blob = await fabriquerVideo(scenes, audio, (f, texte) => etape(texte || "Fabrication de la vidéo…", f),
    { contexteAudio: options.contexteAudio, methode: options.methode });
  return { blob, total, lufs, scenes: scenes.length, nouveaux, voixGardees: reutilisees, voixTotal: aGenerer };
}

// Reel court : le verset de la dernière slide lu par la voix, mot à mot.
export async function creerReelVerset(etude, options = {}, etape = () => {}) {
  etape("Préparation…", 0);
  const fin = etude.slides[etude.slides.length - 1];
  const descriptions = Object.fromEntries(etude.personnages.map((p) => [p.id, p]));
  const specs = {};
  for (const p of fin.persos) specs[p.id] = (await obtenir(descriptions[p.id] || { id: p.id, nom: p.id, type: "homme" })).spec;
  let buffer = null;
  if (options.voix) buffer = await decoder(options.voix);
  let gardee = false;
  if (!options.voix && options.cle) {
    etape("Voix du verset…", 0);
    const v = await voixGardeeOuGeneree(fin.titre, options.cle, options.voiceId);
    gardee = v.gardee;
    buffer = await decoder(v.octets);
  }
  const mesure = new Cairo(Object.assign(document.createElement("canvas"), { width: 10, height: 10 }));
  const info = buffer ? { duree: buffer.duration, env: enveloppe(buffer.getChannelData(0), buffer.sampleRate) } : null;
  const scene = new SceneVerset(etude, specs, mesure, info, appelPartage(etude), await chargerDecors());
  let audio = null, lufs = null;
  if (buffer) {
    etape("Mixage du son…", 0);
    await new Promise((r) => setTimeout(r, 0));
    ({ buffer: audio, lufs } = normaliser(mixer([{ buffer, debut: DEBUT_VOIX }], scene.duree)));
  }
  const blob = await fabriquerVideo([scene], audio, (f, texte) => etape(texte || "Fabrication de la vidéo…", f),
    { contexteAudio: options.contexteAudio, methode: options.methode });
  return { blob, total: scene.duree, lufs, scenes: 1, nouveaux: [], voixGardees: gardee ? 1 : 0, voixTotal: buffer ? 1 : 0 };
}
