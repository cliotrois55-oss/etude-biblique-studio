"""Lecture du bloc ===ETUDE=== … ===FIN=== (même logique que public/js/bloc.js)."""
import re
import unicodedata

HEAD_KEYS = ["LIVRE", "SERIE", "LEGENDE", "HASHTAGS", "PARTAGE"]
SLIDE_KEYS = ["ETIQUETTE", "TITRE", "FR", "EN", "REF", "VOIX", "PERSOS", "LIEU"]


class BlocError(ValueError):
    pass


def _sans_accents(s):
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def _clean(line):
    line = line.replace(" ", " ")
    # copier depuis l'écran de ChatGPT ajoute parfois des « \ » en début et fin de ligne (échappements Markdown)
    line = re.sub(r"^\s*\\(?=[=\-])", "", line)
    line = re.sub(r"\\\s*$", "", line)
    line = re.sub(r"^\s*[-*•]\s+(?=[A-ZÉ]+\s*:)", "", line)
    line = line.replace("**", "")
    if re.match(r"^\s*`{3,}", line):
        return ""
    return line.rstrip()


def _key(line, keys):
    m = re.match(r"^\s*([A-ZÉÈ]+)\s*:\s?(.*)$", line)
    if not m:
        return None
    k = _sans_accents(m.group(1))
    return (k, m.group(2).strip()) if k in keys else None


def parse_persos(value):
    out = []
    for s in (value or "").split(","):
        s = s.strip()
        if not s:
            continue
        m = re.match(r"^([^()]+?)\s*(?:\(([^)]*)\))?$", s)
        out.append({"id": m.group(1).strip().lower(), "humeur": (m.group(2) or "neutre").strip().lower()})
    return out


def parse_perso(value):
    p = [x.strip() for x in value.split("|")]
    p += [""] * (8 - len(p))
    return {
        "id": p[0].lower(), "nom": p[1] or p[0], "type": p[2].lower(), "age": p[3].lower(),
        "cheveux": p[4].lower(), "coiffe": p[5].lower(), "vetement": p[6].lower(), "accessoire": p[7].lower(),
    }


def parse_bloc(text):
    if not text or not text.strip():
        raise BlocError("Le texte est vide.")
    lines = [_clean(l) for l in text.replace("\r\n", "\n").replace("\r", "\n").split("\n")]
    try:
        start = next(i for i, l in enumerate(lines) if "===ETUDE===" in l)
    except StopIteration:
        raise BlocError("Je ne trouve pas le début du bloc (===ETUDE===).")
    try:
        end = next(i for i, l in enumerate(lines) if i > start and "===FIN===" in l)
    except StopIteration:
        raise BlocError("Le bloc n'est pas complet : il manque ===FIN===.")

    etude = {"livre": "", "serie": "", "legende": "", "hashtags": "", "partage": "", "slides": [], "personnages": []}
    section, cur, last = "head", None, None
    paragraphe = False  # ligne vide vue : la légende garde ses paragraphes
    for raw in lines[start + 1:end]:
        line = raw.strip()
        if not line:
            paragraphe = True
            continue
        sep = "\n\n" if last == "legende" and paragraphe else " "
        paragraphe = False
        if re.match(r"^-{3}\s*SLIDE\s*-{3}$", line, re.I):
            section = "slide"
            cur = {k.lower(): "" for k in SLIDE_KEYS}
            etude["slides"].append(cur)
            last = None
            continue
        if re.match(r"^-{3}\s*PERSONNAGES\s*-{3}$", line, re.I):
            section, last = "persos", None
            continue
        if not line:
            continue
        if section in ("head", "slide"):
            target = etude if section == "head" else cur
            kv = _key(line, HEAD_KEYS if section == "head" else SLIDE_KEYS)
            if kv:
                last = kv[0].lower()
                target[last] = kv[1]
            elif last:
                target[last] += sep + line
        else:
            m = re.match(r"^PERSO\s*:\s*(.*)$", line, re.I)
            if m:
                etude["personnages"].append(parse_perso(m.group(1)))

    if not etude["slides"]:
        raise BlocError("Je ne trouve aucune slide (---SLIDE---).")
    if len(etude["slides"]) > 20:
        raise BlocError(f"Le bloc contient {len(etude['slides'])} slides : Instagram en accepte 20 au maximum.")
    noms = {"titre": "le titre", "fr": "le texte français", "en": "la traduction anglaise"}
    for i, s in enumerate(etude["slides"]):
        manque = [noms[k] for k in noms if not s[k]]
        if manque:
            raise BlocError(f"Slide {i + 1} : il manque {' et '.join(manque)}.")
        s["persos"] = parse_persos(s["persos"])
    return etude
