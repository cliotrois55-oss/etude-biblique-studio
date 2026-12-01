// Lecture du bloc ===ETUDE=== … ===FIN=== écrit par ChatGPT.
// Même logique que reel/bloc.py : si tu changes le format, change les deux.

export class BlocError extends Error {}

const HEAD_KEYS = ["LIVRE", "SERIE", "LEGENDE", "HASHTAGS"];
const SLIDE_KEYS = ["ETIQUETTE", "TITRE", "FR", "EN", "REF", "VOIX", "PERSOS"];

// Nettoie ce que ChatGPT ajoute parfois : **gras**, puces, blocs de code, espaces insécables.
function clean(line) {
  return line
    .replace(/ /g, " ")
    .replace(/^\s*[-*•]\s+(?=[A-ZÉ]+\s*:)/, "")
    .replace(/\*\*/g, "")
    .replace(/^\s*`{3,}.*$/, "")
    .trimEnd();
}

function keyOf(line, keys) {
  const m = line.match(/^\s*([A-ZÉÈ]+)\s*:\s?(.*)$/);
  if (!m) return null;
  const k = m[1].normalize("NFD").replace(/[̀-ͯ]/g, "");
  return keys.includes(k) ? [k, m[2].trim()] : null;
}

export function parsePersos(value) {
  if (!value) return [];
  return value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const m = s.match(/^([^()]+?)\s*(?:\(([^)]*)\))?$/);
      return { id: m[1].trim().toLowerCase(), humeur: (m[2] || "neutre").trim().toLowerCase() };
    });
}

export function parsePerso(value) {
  const p = value.split("|").map((s) => s.trim());
  return {
    id: (p[0] || "").toLowerCase(),
    nom: p[1] || p[0] || "",
    type: (p[2] || "").toLowerCase(),
    age: (p[3] || "").toLowerCase(),
    cheveux: (p[4] || "").toLowerCase(),
    coiffe: (p[5] || "").toLowerCase(),
    vetement: (p[6] || "").toLowerCase(),
    accessoire: (p[7] || "").toLowerCase(),
  };
}

export function parseBloc(text) {
  if (!text || !text.trim()) throw new BlocError("Le texte est vide. Colle d'abord la réponse de ChatGPT.");
  const lines = text.replace(/\r\n?/g, "\n").split("\n").map(clean);
  const start = lines.findIndex((l) => l.includes("===ETUDE==="));
  if (start < 0)
    throw new BlocError("Je ne trouve pas le début du bloc (===ETUDE===). Copie toute la réponse de ChatGPT, jusqu'à la fin.");
  let end = lines.findIndex((l, i) => i > start && l.includes("===FIN==="));
  if (end < 0)
    throw new BlocError("Le bloc n'est pas complet : il manque ===FIN=== à la fin. Copie la réponse de ChatGPT jusqu'au bout.");

  const etude = { livre: "", serie: "", legende: "", hashtags: "", slides: [], personnages: [] };
  let section = "head";
  let cur = null; // objet en cours
  let lastKey = null;

  for (const raw of lines.slice(start + 1, end)) {
    const line = raw.trim();
    if (/^-{3}\s*SLIDE\s*-{3}$/i.test(line)) {
      section = "slide";
      cur = { etiquette: "", titre: "", fr: "", en: "", ref: "", voix: "", persos: "" };
      etude.slides.push(cur);
      lastKey = null;
      continue;
    }
    if (/^-{3}\s*PERSONNAGES\s*-{3}$/i.test(line)) {
      section = "persos";
      lastKey = null;
      continue;
    }
    if (!line) continue;

    if (section === "head") {
      const kv = keyOf(line, HEAD_KEYS);
      if (kv) { etude[kv[0].toLowerCase()] = kv[1]; lastKey = kv[0].toLowerCase(); }
      else if (lastKey) etude[lastKey] += " " + line;
    } else if (section === "slide") {
      const kv = keyOf(line, SLIDE_KEYS);
      if (kv) { cur[kv[0].toLowerCase()] = kv[1]; lastKey = kv[0].toLowerCase(); }
      else if (lastKey) cur[lastKey] += " " + line;
    } else {
      const m = line.match(/^PERSO\s*:\s*(.*)$/i);
      if (m) etude.personnages.push(parsePerso(m[1]));
    }
  }

  if (!etude.slides.length)
    throw new BlocError("Je ne trouve aucune slide (---SLIDE---) dans le bloc. Demande à ChatGPT de refaire le bloc final.");
  etude.slides.forEach((s, i) => {
    const manque = [];
    if (!s.titre) manque.push("TITRE");
    if (!s.fr) manque.push("FR");
    if (!s.en) manque.push("EN");
    if (manque.length)
      throw new BlocError(`La slide ${i + 1} n'a pas de ${manque.join(", ")}. Demande à ChatGPT de compléter le bloc.`);
    s.persos = parsePersos(s.persos);
  });
  return etude;
}
