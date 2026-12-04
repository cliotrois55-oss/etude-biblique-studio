// Voix ElevenLabs, mixage aux bons moments et volume normalisé à −16 LUFS (ITU-R BS.1770).

export const TAUX = 48000;
export const LUFS = -16;
const CRETE_MAX = Math.pow(10, -1.5 / 20); // −1,5 dBFS

// Modèle v3 (le plus naturel, choisi le 1er décembre 2026 : la v2 était trop monotone).
// En v3, la stabilité ne prend que 0 (créatif), 0,5 (naturel) ou 1 (robuste).
export const MODELE = "eleven_v3";
export const REGLAGES = { stability: 0.5 };

export class VoixError extends Error {}

async function erreurElevenLabs(r) {
  let detail = {};
  try { detail = (await r.json()).detail || {}; } catch {}
  const code = detail.code || detail.status || "";
  if (r.status === 401) return new VoixError("La clé ElevenLabs n'est pas bonne. Vérifie-la dans « Réglages des voix ».");
  if (code === "paid_plan_required" || r.status === 402)
    return new VoixError("Cette voix n'est utilisable qu'avec un forfait payant. Choisis une de tes propres voix dans « Réglages des voix ».");
  if (code === "quota_exceeded" || /quota|credit/i.test(detail.message || ""))
    return new VoixError("Il n'y a plus assez de crédits ElevenLabs ce mois-ci pour générer les voix.");
  if (r.status === 429) return new VoixError("ElevenLabs est occupé. Réessaie dans une minute.");
  return new VoixError(`ElevenLabs a refusé la demande (${r.status}). Réessaie plus tard.`);
}

// Voix du compte, pour le choix dans les réglages.
export async function listeVoix(cle) {
  let r;
  try { r = await fetch("https://api.elevenlabs.io/v1/voices", { headers: { "xi-api-key": cle } }); }
  catch { throw new VoixError("Pas de connexion internet : impossible de joindre ElevenLabs."); }
  if (!r.ok) throw await erreurElevenLabs(r);
  const { voices } = await r.json();
  const ordre = { generated: 0, cloned: 1, premade: 2, professional: 3 };
  return voices
    .map((v) => ({ id: v.voice_id, nom: v.name, categorie: v.category, payante: v.category === "professional" }))
    .sort((a, b) => (ordre[a.categorie] ?? 9) - (ordre[b.categorie] ?? 9) || a.nom.localeCompare(b.nom));
}

export async function genererVoix(texte, cle, voiceId) {
  let r;
  try {
    r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": cle, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({ text: texte, model_id: MODELE, voice_settings: REGLAGES }),
    });
  } catch { throw new VoixError("Pas de connexion internet : impossible de générer les voix."); }
  if (!r.ok) throw await erreurElevenLabs(r);
  return r.arrayBuffer();
}

// Un seul contexte pour décoder toutes les voix (Safari limite le nombre de contextes audio).
// Il travaille à 48 kHz : les voix décodées sont directement rééchantillonnées à ce taux.
let contexteDecodage = null;
// ---------- voix gardées dans le téléphone ----------
// Une voix déjà générée (même texte, même voix, même réglage) n'est pas redemandée à ElevenLabs :
// corriger un titre puis relancer le Reel ne dépense pas de crédits pour les phrases inchangées.
const BASE = "etude-biblique-voix", MAGASIN = "voix", GARDER = 80;

function ouvrirBase() {
  return new Promise((ok, ko) => {
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(MAGASIN, { keyPath: "cle" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
}
function requete(store, action) {
  return new Promise((ok, ko) => { const r = action(store); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
}
async function empreinte(texte, voiceId) {
  const brut = new TextEncoder().encode(`${MODELE}|${voiceId}|${JSON.stringify(REGLAGES)}|${texte.trim()}`);
  const h = await crypto.subtle.digest("SHA-256", brut);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Renvoie { octets, gardee } : gardee = true si la voix venait du téléphone (aucun crédit dépensé).
export async function voixGardeeOuGeneree(texte, cle, voiceId) {
  let base = null, id = null;
  try {
    base = await ouvrirBase();
    id = await empreinte(texte, voiceId);
    const trouvee = await requete(base.transaction(MAGASIN).objectStore(MAGASIN), (st) => st.get(id));
    if (trouvee) {
      requete(base.transaction(MAGASIN, "readwrite").objectStore(MAGASIN), (st) => st.put({ ...trouvee, date: Date.now() })).catch(() => {});
      return { octets: trouvee.octets, gardee: true };
    }
  } catch { /* stockage indisponible (navigation privée…) : on génère simplement */ }
  const octets = await genererVoix(texte, cle, voiceId);
  if (base && id) {
    try {
      const st = base.transaction(MAGASIN, "readwrite").objectStore(MAGASIN);
      await requete(st, (s) => s.put({ cle: id, octets, date: Date.now() }));
      // on ne garde que les GARDER voix les plus récentes
      const toutes = await requete(base.transaction(MAGASIN).objectStore(MAGASIN), (s) => s.getAll());
      if (toutes.length > GARDER) {
        const st2 = base.transaction(MAGASIN, "readwrite").objectStore(MAGASIN);
        toutes.sort((a, b) => a.date - b.date).slice(0, toutes.length - GARDER).forEach((v) => st2.delete(v.cle));
      }
    } catch {}
  }
  return { octets, gardee: false };
}

export async function decoder(octets) {
  contexteDecodage ||= new OfflineAudioContext(2, TAUX, TAUX);
  const copie = octets.slice(0);
  const brut = await new Promise((ok, ko) => {
    const p = contexteDecodage.decodeAudioData(copie, ok, () => ko(new Error("voix illisible")));
    if (p && p.then) p.then(ok, () => ko(new Error("voix illisible")));
  });
  return accelerer(brut, VITESSE);
}

// Recolle des morceaux de voix (récit, paroles d'homme…) avec un court silence entre eux.
// Renvoie { buffer, bornes } : bornes[k] = [début, fin] du morceau k, en secondes.
export const BLANC_MORCEAUX = 0.15;
export function recoller(buffers) {
  const taux = buffers[0].sampleRate, blanc = Math.round(BLANC_MORCEAUX * taux);
  const n = buffers.reduce((t, b) => t + b.length, 0) + blanc * (buffers.length - 1);
  const out = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: taux });
  const bornes = [];
  let o = 0;
  buffers.forEach((b, k) => {
    for (let c = 0; c < 2; c++) out.getChannelData(c).set(b.getChannelData(Math.min(c, b.numberOfChannels - 1)), o);
    bornes.push([o / taux, (o + b.length) / taux]);
    o += b.length + (k < buffers.length - 1 ? blanc : 0);
  });
  return { buffer: out, bornes };
}

// ---------- débit de la voix ----------
// La voix est jouée un peu plus vite, sans changer sa hauteur (WSOLA : on recolle des morceaux
// de 40 ms choisis pour s'enchaîner sans à-coup). Fait ici plutôt que chez ElevenLabs : le réglage
// « speed » n'est pas fiable en v3, et les voix déjà gardées en profitent sans dépenser de crédits.
// Le moteur Python fait la même chose avec le filtre atempo de ffmpeg (même VITESSE).
export const VITESSE = 1.1;

export function accelerer(buffer, vitesse) {
  if (vitesse === 1) return buffer;
  const taux = buffer.sampleRate, nc = buffer.numberOfChannels;
  const src = [...Array(nc)].map((_, c) => buffer.getChannelData(c));
  const L = src[0].length;
  const FEN = Math.round(0.04 * taux), HS = FEN >> 1, HA = HS * vitesse, TOL = Math.round(0.012 * taux);
  const n = Math.floor(L / vitesse);
  const out = [...Array(nc)].map(() => new Float32Array(n + FEN));
  const hann = new Float32Array(FEN);
  for (let i = 0; i < FEN; i++) hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / FEN);
  const mono = nc > 1 ? src[0].map((v, i) => (v + src[1][i]) / 2) : src[0];
  let pos = 0; // début du morceau d'entrée choisi précédemment
  for (let k = 0; k * HS < n; k++) {
    const vise = Math.round(k * HA);
    let meilleur = Math.min(Math.max(vise, 0), Math.max(0, L - FEN));
    if (k > 0) {
      // la suite naturelle du morceau précédent : c'est à elle que le nouveau morceau doit ressembler
      const suite = pos + HS;
      let score = -Infinity;
      for (let d = -TOL; d <= TOL; d += 2) {
        const q = vise + d;
        if (q < 0 || q + FEN > L || suite + HS > L) continue;
        let s = 0;
        for (let i = 0; i < HS; i += 6) s += mono[q + i] * mono[suite + i];
        if (s > score) { score = s; meilleur = q; }
      }
    }
    pos = meilleur;
    const o = k * HS;
    for (let c = 0; c < nc; c++) {
      const a = src[c], b = out[c];
      for (let i = 0; i < FEN && pos + i < L; i++) b[o + i] += a[pos + i] * hann[i];
    }
  }
  const res = new AudioBuffer({ length: n, numberOfChannels: nc, sampleRate: taux });
  for (let c = 0; c < nc; c++) res.getChannelData(c).set(out[c].subarray(0, n));
  return res;
}

// pistes : [{ buffer: AudioBuffer, debut: secondes }]
// Mixage « à la main » : OfflineAudioContext.startRendering() ne se termine jamais dans Safari (iPhone compris).
export function mixer(pistes, total) {
  const n = Math.ceil(total * TAUX);
  const out = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: TAUX });
  for (const p of pistes) {
    const b = p.buffer, debut = Math.round(p.debut * TAUX);
    const pas = b.sampleRate / TAUX; // 1 si déjà à 48 kHz
    for (let c = 0; c < 2; c++) {
      const src = b.getChannelData(Math.min(c, b.numberOfChannels - 1));
      const dst = out.getChannelData(c);
      const m = Math.min(Math.floor(src.length / pas), n - debut);
      if (pas === 1) for (let i = 0; i < m; i++) dst[debut + i] += src[i];
      else for (let i = 0; i < m; i++) {
        const x = i * pas, k = Math.floor(x), f = x - k;
        dst[debut + i] += src[k] * (1 - f) + (src[k + 1] ?? src[k]) * f;
      }
    }
  }
  return out;
}

// ---------- sonie intégrée (BS.1770-4, filtres K à 48 kHz) ----------
function biquad(x, b, a) {
  const y = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}

export function sonie(buffer) {
  const B1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], A1 = [1, -1.69065929318241, 0.73248077421585];
  const B2 = [1, -2, 1], A2 = [1, -1.99004745483398, 0.99007225036621];
  const canaux = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) canaux.push(biquad(biquad(buffer.getChannelData(c), B1, A1), B2, A2));
  const bloc = Math.round(0.4 * buffer.sampleRate), pas = Math.round(0.1 * buffer.sampleRate);
  const z = [];
  for (let d = 0; d + bloc <= buffer.length; d += pas) {
    let s = 0;
    for (const ch of canaux) { let m = 0; for (let i = d; i < d + bloc; i++) m += ch[i] * ch[i]; s += m / bloc; }
    z.push(s);
  }
  const L = (v) => -0.691 + 10 * Math.log10(v);
  const abs = z.filter((v) => L(v) > -70);
  if (!abs.length) return -Infinity;
  const moy = abs.reduce((s, v) => s + v, 0) / abs.length;
  const rel = abs.filter((v) => L(v) > L(moy) - 10);
  return L(rel.reduce((s, v) => s + v, 0) / rel.length);
}

// Ramène le mixage à −16 LUFS sans dépasser −1,5 dBFS en crête.
export function normaliser(buffer) {
  const avant = sonie(buffer);
  if (!isFinite(avant)) return { buffer, lufs: avant };
  const gain = Math.pow(10, (LUFS - avant) / 20);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const d = buffer.getChannelData(c);
    for (let i = 0; i < d.length; i++) {
      let v = d[i] * gain;
      // limiteur doux au-dessus du seuil : la voix garde son volume, seules les crêtes sont arrondies
      const a = Math.abs(v);
      if (a > CRETE_MAX * 0.9) {
        const s = CRETE_MAX * 0.9, reste = CRETE_MAX - s;
        v = Math.sign(v) * (s + reste * Math.tanh((a - s) / reste));
      }
      d[i] = v;
    }
  }
  return { buffer, lufs: sonie(buffer) };
}
