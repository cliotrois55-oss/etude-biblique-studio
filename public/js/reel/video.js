// Fabrique le MP4 (H.264 1080×1920, 30 i/s, AAC 48 kHz) directement dans le téléphone.
// Voie principale : WebCodecs + mp4-muxer (plus rapide que le temps réel).
// Voie de secours (navigateurs sans encodeur) : MediaRecorder, en temps réel.
import { Muxer, ArrayBufferTarget } from "../vendor/mp4-muxer.mjs";
import { Cairo } from "./cairo.js";
import { W, H, FPS } from "./dessin.js";
import { image } from "./scenes.js";
import { TAUX } from "./audio.js";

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

async function viaWebCodecs(scenes, audio, progres) {
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: "avc", width: W, height: H, frameRate: FPS },
    audio: audio ? { codec: "aac", numberOfChannels: 2, sampleRate: TAUX } : undefined,
    fastStart: "in-memory",
  });
  let erreur = null;
  const venc = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: (e) => (erreur = e) });
  venc.configure({ ...VIDEO, latencyMode: "quality" });

  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = new Cairo(canvas);
  const liste = images(scenes);
  for (let f = 0; f < liste.length; f++) {
    if (erreur) throw erreur;
    const [i, t] = liste[f];
    image(ctx, scenes, i, t);
    const vf = new VideoFrame(canvas, { timestamp: Math.round((f * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
    venc.encode(vf, { keyFrame: f % (FPS * 2) === 0 });
    vf.close();
    while (venc.encodeQueueSize > 4) await new Promise((r) => setTimeout(r, 5));
    if (f % 10 === 0) { progres(f / liste.length); await pause(); }
  }
  await venc.flush();

  if (audio) {
    const aenc = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: (e) => (erreur = e) });
    aenc.configure(AUDIO);
    const n = Math.min(audio.length, Math.round(liste.length / FPS * TAUX));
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
    }
    await aenc.flush();
  }
  muxer.finalize();
  progres(1);
  return new Blob([target.buffer], { type: "video/mp4" });
}

// Secours : on joue le Reel en temps réel et on l'enregistre.
async function viaMediaRecorder(scenes, audio, progres) {
  const types = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2", "video/mp4;codecs=avc1,mp4a",
    "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"];
  const type = types.find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
  if (!type) throw new Error("Ce téléphone ne sait pas fabriquer de vidéo. Mets à jour son système, ou essaie avec Chrome.");
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = new Cairo(canvas);
  const flux = canvas.captureStream(FPS);
  let ac = null, src = null;
  if (audio) {
    ac = new AudioContext({ sampleRate: TAUX });
    const dest = ac.createMediaStreamDestination();
    src = ac.createBufferSource(); src.buffer = audio; src.connect(dest);
    dest.stream.getAudioTracks().forEach((t) => flux.addTrack(t));
  }
  const morceaux = [];
  const rec = new MediaRecorder(flux, { mimeType: type, videoBitsPerSecond: 8_000_000 });
  rec.ondataavailable = (e) => e.data.size && morceaux.push(e.data);
  const fini = new Promise((r) => (rec.onstop = r));
  const liste = images(scenes);
  const total = liste.length / FPS;
  image(ctx, scenes, 0, 0);
  rec.start(1000);
  if (src) src.start();
  const t0 = performance.now();
  await new Promise((ok) => {
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      if (t >= total) return ok();
      let reste = t, i = 0;
      while (i < scenes.length - 1 && reste >= scenes[i].duree) { reste -= scenes[i].duree; i++; }
      image(ctx, scenes, i, reste);
      progres(t / total);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  rec.stop();
  await fini;
  if (ac) ac.close();
  progres(1);
  return new Blob(morceaux, { type: type.split(";")[0] });
}

export async function fabriquerVideo(scenes, audio, progres = () => {}) {
  if (await encodeurDisponible()) return viaWebCodecs(scenes, audio, progres);
  return viaMediaRecorder(scenes, audio, progres);
}
