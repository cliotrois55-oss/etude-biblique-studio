// Lit un fichier MP4/M4A (classique ou fragmenté, comme ceux de MediaRecorder) et en extrait
// les trames AAC brutes de la première piste audio, avec leurs instants (µs).
// Sert quand le navigateur sait enregistrer du son AAC mais pas l'encoder (Safari sur iPhone).

const CONTENEURS = new Set(["moov", "trak", "mdia", "minf", "stbl", "moof", "traf", "mvex", "edts", "dinf"]);

function* boites(v, debut, fin) {
  let p = debut;
  while (p + 8 <= fin) {
    let taille = v.getUint32(p);
    const type = String.fromCharCode(v.getUint8(p + 4), v.getUint8(p + 5), v.getUint8(p + 6), v.getUint8(p + 7));
    let entete = 8;
    if (taille === 1) { taille = Number(v.getBigUint64(p + 8)); entete = 16; }
    else if (taille === 0) taille = fin - p;
    if (taille < entete || p + taille > fin) break;
    yield { type, debut: p, contenu: p + entete, fin: p + taille };
    p += taille;
  }
}

function enfant(v, b, type) {
  for (const e of boites(v, b.contenu, b.fin)) if (e.type === type) return e;
  return null;
}
function chemin(v, b, ...types) {
  for (const t of types) { if (!b) return null; b = enfant(v, b, t); }
  return b;
}

// Descripteurs MPEG-4 (esds) : longueur codée sur 1 à 4 octets.
function descripteur(v, p) {
  const tag = v.getUint8(p++);
  let n = 0;
  for (let i = 0; i < 4; i++) { const o = v.getUint8(p++); n = (n << 7) | (o & 0x7f); if (!(o & 0x80)) break; }
  return { tag, contenu: p, fin: p + n };
}

function lireEsds(v, esds) {
  let p = esds.contenu + 4;
  const es = descripteur(v, p);
  if (es.tag !== 0x03) return null;
  p = es.contenu + 2;
  const drapeaux = v.getUint8(p++);
  if (drapeaux & 0x80) p += 2;
  if (drapeaux & 0x40) p += 1 + v.getUint8(p);
  if (drapeaux & 0x20) p += 2;
  const dc = descripteur(v, p);
  if (dc.tag !== 0x04) return null;
  const dsi = descripteur(v, dc.contenu + 13);
  if (dsi.tag !== 0x05) return null;
  return new Uint8Array(v.buffer, v.byteOffset + dsi.contenu, dsi.fin - dsi.contenu).slice();
}

export function lireAAC(arrayBuffer, { piste: typeVoulu = "soun" } = {}) {
  const v = new DataView(arrayBuffer);
  const racine = [...boites(v, 0, v.byteLength)];
  const moov = racine.find((b) => b.type === "moov");
  if (!moov) throw new Error("fichier son sans en-tête (moov)");

  // piste audio
  let piste = null;
  for (const trak of boites(v, moov.contenu, moov.fin)) {
    if (trak.type !== "trak") continue;
    const hdlr = chemin(v, trak, "mdia", "hdlr");
    const type = hdlr && String.fromCharCode(...new Uint8Array(arrayBuffer, hdlr.contenu + 8, 4));
    if (type === typeVoulu) { piste = trak; break; }
  }
  if (!piste) throw new Error("pas de piste audio dans l'enregistrement");
  const tkhd = enfant(v, piste, "tkhd");
  const idPiste = v.getUint8(tkhd.contenu) === 1 ? v.getUint32(tkhd.contenu + 20) : v.getUint32(tkhd.contenu + 12);
  const mdhd = chemin(v, piste, "mdia", "mdhd");
  const echelle = v.getUint8(mdhd.contenu) === 1 ? v.getUint32(mdhd.contenu + 20) : v.getUint32(mdhd.contenu + 12);
  const stbl = chemin(v, piste, "mdia", "minf", "stbl");
  const stsd = enfant(v, stbl, "stsd");
  const entree = [...boites(v, stsd.contenu + 8, stsd.fin)][0];
  if (typeVoulu === "soun" && (!entree || entree.type !== "mp4a")) throw new Error(`son enregistré en ${entree ? entree.type : "?"}, pas en AAC`);
  const version = v.getUint16(entree.contenu + 8);
  const canaux = v.getUint16(entree.contenu + 16);
  const taux = v.getUint32(entree.contenu + 24) >>> 16;
  const suite = entree.contenu + 28 + (version === 1 ? 16 : version === 2 ? 36 : 0);
  let description = null;
  for (const b of boites(v, suite, entree.fin)) if (b.type === "esds") description = lireEsds(v, b);
  if (!description) {
    // parfois l'esds est rangé dans une boîte « wave » (format QuickTime)
    for (const b of boites(v, suite, entree.fin)) if (b.type === "wave") {
      const e = enfant(v, b, "esds"); if (e) description = lireEsds(v, e);
    }
  }

  const trames = [];
  let t = 0;
  const ajouter = (debut, taille, duree) => {
    trames.push({ data: new Uint8Array(arrayBuffer, debut, taille).slice(), timestamp: (t * 1e6) / echelle, duration: (duree * 1e6) / echelle });
    t += duree;
  };

  // fichier classique : tables stsz / stco / stsc / stts
  const stsz = enfant(v, stbl, "stsz");
  const nClassique = stsz ? v.getUint32(stsz.contenu + 8) : 0;
  if (nClassique > 0) {
    const tailleFixe = v.getUint32(stsz.contenu + 4);
    const tailles = [];
    for (let i = 0; i < nClassique; i++) tailles.push(tailleFixe || v.getUint32(stsz.contenu + 12 + 4 * i));
    const co = enfant(v, stbl, "stco") || enfant(v, stbl, "co64");
    const nChunks = v.getUint32(co.contenu + 4);
    const offsets = [];
    for (let i = 0; i < nChunks; i++)
      offsets.push(co.type === "co64" ? Number(v.getBigUint64(co.contenu + 8 + 8 * i)) : v.getUint32(co.contenu + 8 + 4 * i));
    const stsc = enfant(v, stbl, "stsc");
    const regles = [];
    for (let i = 0, n = v.getUint32(stsc.contenu + 4); i < n; i++)
      regles.push([v.getUint32(stsc.contenu + 8 + 12 * i), v.getUint32(stsc.contenu + 12 + 12 * i)]);
    const stts = enfant(v, stbl, "stts");
    const durees = [];
    for (let i = 0, n = v.getUint32(stts.contenu + 4); i < n; i++) {
      const c = v.getUint32(stts.contenu + 8 + 8 * i), d = v.getUint32(stts.contenu + 12 + 8 * i);
      for (let k = 0; k < c; k++) durees.push(d);
    }
    let s = 0;
    for (let c = 0; c < nChunks && s < nClassique; c++) {
      let parChunk = 0;
      for (const [premier, n] of regles) if (c + 1 >= premier) parChunk = n;
      let p = offsets[c];
      for (let k = 0; k < parChunk && s < nClassique; k++, s++) { ajouter(p, tailles[s], durees[s] ?? 1024); p += tailles[s]; }
    }
  }

  // fichier fragmenté : moof / traf / tfhd / trun
  let defautDuree = 1024, defautTaille = 0;
  const trex = moov && chemin(v, moov, "mvex");
  if (trex) for (const b of boites(v, trex.contenu, trex.fin)) if (b.type === "trex" && v.getUint32(b.contenu + 4) === idPiste) {
    defautDuree = v.getUint32(b.contenu + 12); defautTaille = v.getUint32(b.contenu + 16);
  }
  for (const moof of racine.filter((b) => b.type === "moof")) {
    for (const traf of boites(v, moof.contenu, moof.fin)) {
      if (traf.type !== "traf") continue;
      const tfhd = enfant(v, traf, "tfhd");
      const fl = v.getUint32(tfhd.contenu) & 0xffffff;
      if (v.getUint32(tfhd.contenu + 4) !== idPiste) continue;
      let p = tfhd.contenu + 8, base = moof.debut, dDuree = defautDuree, dTaille = defautTaille;
      if (fl & 0x1) { base = Number(v.getBigUint64(p)); p += 8; }
      if (fl & 0x2) p += 4;
      if (fl & 0x8) { dDuree = v.getUint32(p); p += 4; }
      if (fl & 0x10) { dTaille = v.getUint32(p); p += 4; }
      let suite = base; // sans data_offset, les données d'un trun suivent celles du précédent
      for (const trun of boites(v, traf.contenu, traf.fin)) {
        if (trun.type !== "trun") continue;
        const f = v.getUint32(trun.contenu) & 0xffffff;
        const n = v.getUint32(trun.contenu + 4);
        let q = trun.contenu + 8, donnees = suite;
        if (f & 0x1) { donnees = base + v.getInt32(q); q += 4; }
        if (f & 0x4) q += 4;
        for (let i = 0; i < n; i++) {
          let d = dDuree, s = dTaille;
          if (f & 0x100) { d = v.getUint32(q); q += 4; }
          if (f & 0x200) { s = v.getUint32(q); q += 4; }
          if (f & 0x400) q += 4;
          if (f & 0x800) q += 4;
          ajouter(donnees, s, d);
          donnees += s;
        }
        suite = donnees;
      }
    }
  }
  if (!trames.length) throw new Error("aucune trame AAC dans l'enregistrement");
  return { taux, canaux, description, trames };
}
