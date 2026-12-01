// Fabrique le MP4 (H.264 1080×1920, 30 i/s, AAC 48 kHz) directement dans le téléphone.
// Voie principale : WebCodecs + mp4-muxer (plus rapide que le temps réel).
// Voie de secours (navigateurs sans encodeur) : MediaRecorder, en temps réel.
import { Muxer, ArrayBufferTarget } from "../vendor/mp4-muxer.mjs";
import { Cairo } from "./cairo.js";
import { W, H, FPS } from "./dessin.js";
import { image } from "./scenes.js";
import { TAUX } from "./audio.js";
import { lireAAC } from "./mp4lire.js";

const VIDEO = { codec: "avc1.640028", width: W, height: H, bitrate: 8_000_000, framerate: FPS };
const AUDIO = { codec: "mp4a.40.2", sampleRate: TAUX, numberOfChannels: 2, bitrate: 192_000 };

export async function encodeurDisponible() {
  try {
    if (typeof VideoEncoder === "undefined") return false;
    if (!(await VideoEncoder.isConfigSupported(VIDEO)).supported) return false;
    if (typeof AudioEncoder === "undefined") return false;
    return (await AudioEncoder.isConfigSupported(AUDIO)).supported;
  } catch { return false; }
}

// Liste (scène, temps local) de chaque image du Reel.
function images(scenes) {
  const out = [];
  scenes.forEach((sc, i) => { const n = Math.round(sc.duree * FPS); for (let k = 0; k < n; k++) out.push([i, k / FPS]); });
  return out;
}

const pause = () => new Promise((r) => setTimeout(r, 0));

// Rejette si la promesse ne se termine pas à temps (certains téléphones restent bloqués au lieu d'échouer).
function delai(promesse, ms, etape) {
  let t;
  return Promise.race([
    promesse.finally(() => clearTimeout(t)),
    new Promise((_, ko) => { t = setTimeout(() => ko(new Error(`bloqué à l'étape « ${etape} »`)), ms); }),
  ]);
}

async function encoderSon(audio, duree) {
  const morceaux = [];
  let erreur = null;
  const aenc = new AudioEncoder({ output: (c, m) => morceaux.push([c, m]), error: (e) => (erreur = e) });
  aenc.configure(AUDIO);
  const n = Math.min(audio.length, Math.round(duree * TAUX));
  const g = audio.getChannelData(0), d = audio.getChannelData(1);
  const BLOC = 1024;
  for (let s = 0; s < n; s += BLOC) {
    const k = Math.min(BLOC, n - s);
    const data = new Float32Array(k * 2);
    data.set(g.subarray(s, s + k), 0);
    data.set(d.subarray(s, s + k), k);
    const ad = new AudioData({ format: "f32-planar", sampleRate: TAUX, numberOfFrames: k, numberOfChannels: 2,
      timestamp: Math.round((s * 1e6) / TAUX), data });
    aenc.encode(ad); ad.close();
    if (erreur) throw erreur;
    if (s % (BLOC * 200) === 0) await pause();
  }
  await delai(aenc.flush(), 20000, "encodage du son");
  try { aenc.close(); } catch {}
  if (erreur) throw erreur;
  if (!morceaux.length) throw new Error("l'encodeur de son n'a rien produit");
  return morceaux;
}

// sonExterne : { taux, canaux, description, trames: [{ data, timestamp, duration }] } (µs), déjà en AAC
async function viaWebCodecs(scenes, audio, progres, sonExterne = null) {
  const liste = images(scenes);
  // 1. le son d'abord : quelques secondes, et un problème se voit tout de suite
  let son = null;
  if (audio && !sonExterne) { progres(0, "Encodage du son…"); son = await encoderSon(audio, liste.length / FPS); }

  const target = new ArrayBufferTarget();
  const audioMux = son ? { codec: "aac", numberOfChannels: 2, sampleRate: TAUX }
    : sonExterne ? { codec: "aac", numberOfChannels: sonExterne.canaux, sampleRate: sonExterne.taux } : undefined;
  const muxer = new Muxer({
    target,
    video: { codec: "avc", width: W, height: H, frameRate: FPS },
    audio: audioMux,
    fastStart: "in-memory",
  });
  if (son) for (const [c, m] of son) muxer.addAudioChunk(c, m);
  if (sonExterne) {
    const t0 = sonExterne.trames[0].timestamp;
    const fin = (liste.length / FPS) * 1e6;
    sonExterne.trames.forEach((tr, i) => {
      const ts = tr.timestamp - t0;
      if (ts > fin) return;
      const meta = i === 0 && sonExterne.description
        ? { decoderConfig: { codec: "mp4a.40.2", numberOfChannels: sonExterne.canaux, sampleRate: sonExterne.taux, description: sonExterne.description } }
        : undefined;
      muxer.addAudioChunkRaw(tr.data, "key", ts, tr.duration, meta);
    });
  }

  // 2. les images
  let erreur = null, sorties = 0;
  const venc = new VideoEncoder({ output: (c, m) => { sorties++; muxer.addVideoChunk(c, m); }, error: (e) => (erreur = e) });
  venc.configure({ ...VIDEO, latencyMode: "quality" });
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = new Cairo(canvas);
  for (let f = 0; f < liste.length; f++) {
    if (erreur) throw erreur;
    const [i, t] = liste[f];
    image(ctx, scenes, i, t);
    const vf = new VideoFrame(canvas, { timestamp: Math.round((f * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
    venc.encode(vf, { keyFrame: f % (FPS * 2) === 0 });
    vf.close();
    const t0 = performance.now();
    while (venc.encodeQueueSize > 4) {
      if (performance.now() - t0 > 20000) throw new Error("bloqué à l'étape « encodage des images »");
      await new Promise((r) => setTimeout(r, 5));
    }
    if (f % 10 === 0) { progres(f / liste.length, "Fabrication de la vidéo…"); await pause(); }
  }
  progres(1, "Finalisation des images…");
  await delai(venc.flush(), 30000, "finalisation des images");
  try { venc.close(); } catch {}
  if (erreur) throw erreur;
  if (!sorties) throw new Error("l'encodeur d'images n'a rien produit");

  // 3. le fichier
  progres(1, "Assemblage du fichier…");
  await pause();
  muxer.finalize();
  return new Blob([target.buffer], { type: "video/mp4" });
}

// ---------- enregistrement avec la voix (navigateurs sans encodeur de son, comme Safari sur iPhone) ----------
// contexteAudio : AudioContext créé au moment de l'appui (sur iPhone, le son n'est autorisé qu'ainsi).
function poserDansLaPage(el) {
  // Safari n'enregistre un canvas (et ne lit une vidéo) que s'il est dans la page : on le pose, presque invisible.
  el.style.cssText = "position:fixed;left:0;bottom:0;width:2px;height:4px;opacity:0.01;pointer-events:none";
  document.body.append(el);
  return el;
}

async function enregistreur(canvas, audio, contexteAudio) {
  const types = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2", "video/mp4;codecs=avc1,mp4a",
    "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"];
  const type = types.find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
  if (!type) throw new Error("Ce téléphone ne sait pas fabriquer de vidéo. Mets à jour son système, ou essaie avec Chrome.");
  const flux = canvas.captureStream(FPS);
  let ac = null, src = null;
  if (audio) {
    ac = contexteAudio && contexteAudio.state !== "closed" ? contexteAudio : new AudioContext();
    const dest = ac.createMediaStreamDestination();
    // Safari n'accepte qu'un AudioBuffer fabriqué par ce contexte : on recopie le son dedans.
    const g = audio.getChannelData(0), d = audio.getChannelData(1);
    const tampon = ac.createBuffer(2, g.length, TAUX);
    tampon.getChannelData(0).set(g);
    tampon.getChannelData(1).set(d);
    src = ac.createBufferSource(); src.buffer = tampon; src.connect(dest);
    dest.stream.getAudioTracks().forEach((t) => flux.addTrack(t));
    if (ac.state !== "running") {
      // Sans appui du doigt, Safari ne démarre jamais le son : on n'attend pas indéfiniment.
      await delai(ac.resume(), 3000, "démarrage du son").catch(() => {});
      if (ac.state !== "running")
        throw new Error("le son n'a pas pu démarrer. Touche à nouveau « Créer le Reel » (sans changer d'appli pendant la fabrication)");
    }
  }
  const morceaux = [];
  const rec = new MediaRecorder(flux, { mimeType: type, videoBitsPerSecond: 8_000_000 });
  rec.ondataavailable = (e) => e.data.size && morceaux.push(e.data);
  const fini = new Promise((r) => (rec.onstop = r));
  return {
    demarrer() { rec.start(1000); },
    demarrerSon() { if (src) src.start(); },
    async arreter() {
      rec.stop();
      await delai(fini, 10000, "fin de l'enregistrement").catch(() => {});
      if (ac) ac.close().catch(() => {});
      if (!morceaux.length) throw new Error("l'enregistrement est vide");
      return new Blob(morceaux, { type: type.split(";")[0] });
    },
  };
}

const messageTempsReel = (base) => document.hidden
  ? "⚠️ Reviens dans l'appli : l'enregistrement a besoin que l'écran reste allumé…" : base;

// Enregistre le son seul (en AAC) en le jouant en temps réel dans un MediaRecorder : c'est léger,
// donc rien ne saute, et Safari sait le faire même sans encodeur de son.
async function enregistrerSon(audio, contexteAudio, duree, progres) {
  const type = ["audio/mp4;codecs=mp4a.40.2", "audio/mp4"].find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
  if (!type) throw new Error("ce navigateur ne sait pas enregistrer de son AAC");
  const ac = contexteAudio || new AudioContext();
  const dest = ac.createMediaStreamDestination();
  const g = audio.getChannelData(0), d = audio.getChannelData(1);
  const tampon = ac.createBuffer(2, g.length, TAUX);
  tampon.getChannelData(0).set(g);
  tampon.getChannelData(1).set(d);
  const src = ac.createBufferSource(); src.buffer = tampon; src.connect(dest);
  if (ac.state !== "running") {
    await delai(ac.resume(), 3000, "démarrage du son").catch(() => {});
    if (ac.state !== "running")
      throw new Error("le son n'a pas pu démarrer. Touche à nouveau « Créer le Reel » (sans changer d'appli pendant la fabrication)");
  }
  const morceaux = [];
  const rec = new MediaRecorder(dest.stream, { mimeType: type, audioBitsPerSecond: 192_000 });
  rec.ondataavailable = (e) => e.data.size && morceaux.push(e.data);
  const fini = new Promise((r) => (rec.onstop = r));
  rec.start();
  src.start();
  const t0 = performance.now();
  await new Promise((ok) => {
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      progres(Math.min(1, t / duree), messageTempsReel("Enregistrement de la voix (en temps réel)…"));
      if (t >= duree + 0.3) return ok();
      setTimeout(tick, 250);
    };
    tick();
  });
  rec.stop();
  await delai(fini, 10000, "fin de l'enregistrement de la voix").catch(() => {});
  ac.close().catch(() => {});
  if (!morceaux.length) throw new Error("l'enregistrement de la voix est vide");
  return new Blob(morceaux, { type: "audio/mp4" });
}

// Méthode 2 (Safari sur iPhone) : la voix est enregistrée seule en AAC, ses trames sont extraites,
// puis assemblées avec les images encodées image par image → vidéo parfaitement fluide.
async function viaSonEnregistre(scenes, audio, progres, contexteAudio) {
  const duree = images(scenes).length / FPS;
  const fichierSon = await enregistrerSon(audio, contexteAudio, duree, (f, t) => progres(f * 0.5, t));
  const son = lireAAC(await fichierSon.arrayBuffer());
  return viaWebCodecs(scenes, null, (f, t) => progres(0.5 + f * 0.5, t), son);
}

// Méthode 3 (dernier recours) : le Reel est dessiné et enregistré en même temps, en temps réel.
async function viaMediaRecorder(scenes, audio, progres, contexteAudio = null) {
  const canvas = poserDansLaPage(Object.assign(document.createElement("canvas"), { width: W, height: H }));
  const ctx = new Cairo(canvas);
  try {
    const rec = await enregistreur(canvas, audio, contexteAudio);
    const total = images(scenes).length / FPS;
    image(ctx, scenes, 0, 0);
    rec.demarrer();
    rec.demarrerSon();
    const t0 = performance.now();
    await new Promise((ok) => {
      const tick = () => {
        const t = (performance.now() - t0) / 1000;
        if (t >= total) return ok();
        let reste = t, i = 0;
        while (i < scenes.length - 1 && reste >= scenes[i].duree) { reste -= scenes[i].duree; i++; }
        image(ctx, scenes, i, reste);
        progres(t / total, messageTempsReel("Enregistrement de la vidéo (mode de secours, en temps réel)…"));
        setTimeout(tick, 1000 / FPS);
      };
      tick();
    });
    const blob = await rec.arreter();
    progres(1);
    return blob;
  } finally { canvas.remove(); }
}

async function imagesDisponibles() {
  try { return typeof VideoEncoder !== "undefined" && (await VideoEncoder.isConfigSupported(VIDEO)).supported; }
  catch { return false; }
}

export async function fabriquerVideo(scenes, audio, progres = () => {}, { contexteAudio = null, methode = null } = {}) {
  // Méthode 1 : tout est encodé par le téléphone (Chrome, Android, ordinateur).
  if ((!methode || methode === 1) && await encodeurDisponible()) {
    try { return await viaWebCodecs(scenes, audio, progres); }
    catch (e) { console.warn("Méthode 1 impossible :", e); }
  }
  // Méthode 2 : images encodées, voix enregistrée seule puis assemblée (Safari sur iPhone).
  if ((!methode || methode === 2) && await imagesDisponibles()) {
    if (!audio) return viaWebCodecs(scenes, null, progres);
    try { return await viaSonEnregistre(scenes, audio, progres, contexteAudio); }
    catch (e) {
      console.warn("Méthode 2 impossible :", e);
      if (/son n'a pas pu démarrer/.test(e.message)) throw e;
      progres(0, "Plan B : enregistrement en temps réel, garde l'écran allumé…");
    }
  }
  return viaMediaRecorder(scenes, audio, progres, contexteAudio);
}

// Pour les messages d'erreur : ce que le téléphone sait faire.
export async function diagnostic() {
  const ua = navigator.userAgent;
  const ios = ua.match(/OS (\d+)_(\d+)/);
  const appareil = /iPhone|iPad/.test(ua) ? `iOS ${ios ? ios[1] + "." + ios[2] : "?"}` : /Android (\d+)/.test(ua) ? `Android ${ua.match(/Android (\d+)/)[1]}` : "ordinateur";
  const nav = /CriOS|Chrome/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "autre";
  let v = "non", a = "non";
  try { v = typeof VideoEncoder !== "undefined" && (await VideoEncoder.isConfigSupported(VIDEO)).supported ? "oui" : "non"; } catch {}
  try { a = typeof AudioEncoder !== "undefined" && (await AudioEncoder.isConfigSupported(AUDIO)).supported ? "oui" : "non"; } catch {}
  return `${appareil} · ${nav} · images ${v} · son ${a}`;
}
