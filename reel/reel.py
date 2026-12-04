"""Moteur Reel : bloc ===ETUDE=== → MP4 1080×1920 (H.264, 30 i/s, son à −16 LUFS).

Généralisation de reel_luc1.py : les scènes ne sont plus codées en dur, elles sont composées
à partir des slides du bloc (étiquette, titre, référence, personnages et leurs humeurs,
citations « … » de la VOIX en bulles, phrase FR/EN en sous-titres).

Utilisation (depuis la racine du dépôt) :
  python3 reel/reel.py exemples/luc1_bloc.txt                       # voix trouvées à côté du bloc
  python3 reel/reel.py bloc.txt --voix v1.mp3 v2.mp3 …               # voix fournies (une par slide avec VOIX)
  python3 reel/reel.py bloc.txt --elevenlabs                         # génère les voix (ELEVENLABS_API_KEY)
  python3 reel/reel.py bloc.txt --apercu 1@3.5 2@5                    # images PNG : scène@seconde
Dépendances : pycairo, ffmpeg/ffprobe, polices DejaVu installées (public/fonts/).
"""
import argparse
import datetime
import glob
import json
import math
import os
import platform
import re
import subprocess
import sys
import unicodedata
import urllib.request
from multiprocessing import get_context

import cairo

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
sys.path.insert(0, ICI)

from bloc import parse_bloc  # noqa: E402
from dessin import (BG, BROWN, FPS, H, HEART, LINE, MUTED, SANS, SERIF, W, big_symbol, bubble,  # noqa: E402
                    captions, chrome, clamp, ctext, ease_back, ease_out, fade_text, font, heart, prog,
                    rrect, sparkles, wrap, pop, nb_lignes)
import personnages  # noqa: E402
import decors as decors_mod  # noqa: E402

SLOW = 0.72            # l'animation avance à 72 % du temps réel (rythme calme du Reel validé)
FONDU = 0.45           # fondu entre scènes (s)
MARGE_VOIX = 1.0       # durée de scène = voix + ~1 s (dont 0,4 s avant la voix)
DEBUT_VOIX = 0.4       # la voix commence 0,4 s après le début de la scène (comme le Reel validé)
MINIMUM = 7.0          # durée minimale d'une scène (avec ou sans voix)
BONUS_FINAL = 1.5      # la dernière scène dure un peu plus pour le bouton « Enregistre »
LUFS = -16
# Modèle ElevenLabs v3 (le plus naturel ; la v2 était trop monotone). Même réglage que public/js/reel/audio.js.
MODELE_VOIX = "eleven_v3"
REGLAGES_VOIX = {"stability": 0.5}
# Débit de la voix : un peu plus vif, même hauteur (filtre atempo de ffmpeg). Même valeur que VITESSE
# dans public/js/reel/audio.js (là-bas : recollage WSOLA maison, même résultat à l'oreille).
VITESSE = 1.1


def accelerer(chemin, dossier="reel/out/voix_rapides"):
    """Copie WAV 48 kHz de la voix, jouée VITESSE fois plus vite sans changer la hauteur."""
    if VITESSE == 1:
        return chemin
    os.makedirs(dossier, exist_ok=True)
    sortie = os.path.join(dossier, os.path.splitext(os.path.basename(chemin))[0] + f"_x{VITESSE}.wav")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", chemin, "-af", f"aresample=48000,atempo={VITESSE}",
                    "-c:a", "pcm_f32le", sortie], check=True)
    return sortie


# ---------- typographie ----------
def typo_fr(s):
    s = s.replace("'", "’").replace("...", "…")
    s = re.sub(r" +([:;!?»])", " \\1", s)
    return re.sub(r"« +", "« ", s)


def typo_en(s):
    s = s.replace("'", "’").replace("...", "…")
    return re.sub(r'"([^"]*)"', "“\\1”", s)


def typo_ref(s):
    return re.sub(r"(\d)\s*-\s*(\d)", r"\1–\2", s).replace("'", "’")


def slug(s):
    s = "".join(c for c in unicodedata.normalize("NFD", s or "") if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]+", "", s.lower()) or "etude"


def phrases(t):
    return [p.strip() for p in re.split(r"(?<=[.!?…])\s+(?=[A-ZÀ-ÖØ-Þ«“\"])", t) if p.strip()]


# Petits mots devant lesquels on aime couper un titre (même règle que public/js/slide.js).
CHARNIERES = {"et", "ou", "mais", "qui", "que", "qu’il", "qu’elle", "à", "au", "aux", "de", "du", "des", "pour",
              "dans", "avec", "sans", "sur", "par", "en", "ni", "car", "comme", "quand", "si", "parce", "lorsque", "où"}


def couper_titre(ctx, texte, size, maxw):
    """Coupe après une phrase (« Deux annonces. / Deux réactions. ») sinon au plus équilibré."""
    font(ctx, SERIF, size, bold=True)
    w = lambda s: ctx.text_extents(s).x_advance
    mots = texte.split(" ")
    if w(texte) <= maxw and not re.search(r"[.…!?]\s+\S", texte):
        return [texte]
    best = None
    for i in range(1, len(mots)):
        a, b = " ".join(mots[:i]), " ".join(mots[i:])
        if w(a) > maxw or w(b) > maxw:
            continue
        score = abs(w(a) - w(b))
        if re.search(r"[.…!?]$", a):
            score -= 2000
        elif re.search(r"[,;:]$", a):
            score -= 1000
        elif mots[i].lower() in CHARNIERES:
            score -= 500
        if best is None or score < best[0]:
            best = (score, [a, b])
    return best[1] if best else wrap(ctx, texte, maxw)


# ---------- composition d'une scène ----------
def _perso(ctx, x, y, spec, s, t, humeur="neutre", bouche=None):
    personnages.dessiner(ctx, spec, x, y, s, t, humeur=humeur, bouche=bouche)


# Bouton de fin du Reel : la phrase PARTAGE du bloc, sinon une phrase par défaut choisie d'après le livre
# (même règle que public/js/reel/scenes.js).
APPELS = ["Enregistre pour méditer  ♡", "Envoie-le à quelqu'un qui en a besoin  ↗",
          "Partage-le à une personne qui compte pour toi  ↗"]


def lignes_appel(ctx, texte):
    """Bouton de fin : une ligne si elle tient, sinon deux lignes équilibrées (même règle qu'en JS)."""
    font(ctx, SANS, 30)
    if ctx.text_extents(texte).x_advance <= 760:
        return [texte]
    mots = texte.split(" ")
    best = None
    for i in range(1, len(mots)):
        a, b = " ".join(mots[:i]), " ".join(mots[i:])
        e = abs(ctx.text_extents(a).x_advance - ctx.text_extents(b).x_advance)
        if best is None or e < best[0]:
            best = (e, [a, b])
    return best[1] if best else [texte]


def appel_partage(etude):
    if (etude.get("partage") or "").strip():
        return typo_fr(etude["partage"].strip())
    return APPELS[sum(ord(c) for c in etude.get("livre") or "") % len(APPELS)]


def enveloppe(echantillons, taux):
    """Ouverture de bouche image par image (30 i/s) à partir du son d'une voix (mono)."""
    pas = taux / 30
    n = math.ceil(len(echantillons) / pas)
    rms = []
    for k in range(n):
        a, b = int(k * pas), min(len(echantillons), int((k + 1) * pas))
        bloc = echantillons[a:b]
        rms.append(math.sqrt(sum(v * v for v in bloc) / max(1, b - a)))
    m = max(rms) if rms else 1
    m = m or 1
    return [0 if min(1, v / (0.6 * m)) < 0.12 else min(1, v / (0.6 * m)) for v in rms]


def enveloppe_mp3(chemin):
    import array
    brut = subprocess.run(["ffmpeg", "-v", "error", "-i", chemin, "-ac", "1", "-ar", "48000", "-f", "f32le", "-"],
                          capture_output=True, check=True).stdout
    a = array.array("f"); a.frombytes(brut)
    return enveloppe(a, 48000)


def _tete_haut(spec, y, s):
    t = spec["tete"]
    return y - (abs(t["y"]) + t["ry"]) * s * spec.get("echelle", 1.0)


# ---------- qui parle, et avec quelle voix (mêmes règles que public/js/reel/scenes.js) ----------
def orateur_de(persos):
    """Celui qui dit les citations « … » : le premier qui a une humeur, sinon le premier qui ne flotte pas."""
    o = next((i for i, (p, sp) in enumerate(persos) if p["humeur"] != "neutre"), None)
    if o is None:
        o = next((i for i, (p, sp) in enumerate(persos) if sp["mouvement"]["type"] != "flotte"), 0)
    return o


def voix_homme(spec):
    """Le personnage parle-t-il avec une voix d'homme ? (champ « voix » du dessin, sinon son type)"""
    if not spec:
        return False
    if spec.get("voix"):
        return spec["voix"] == "homme"
    t = unicodedata.normalize("NFD", (spec.get("description") or {}).get("type") or "")
    t = "".join(c for c in t if not unicodedata.combining(c)).lower()
    if t in ("femme", "fille"):
        return False
    if t in ("homme", "geant", "garcon", "ange"):
        return True
    return bool(spec.get("barbe"))


def segments_voix(slide, specs):
    """Morceaux de la VOIX : récit (narratrice) et paroles « … » d'un homme (voix d'homme).
    None si la slide n'a pas de parole d'homme (une seule voix, comme avant)."""
    voix = (slide.get("voix") or "").strip()
    persos = [(p, specs[p["id"]]) for p in slide["persos"] if p["id"] in specs][:3]
    if not persos or not re.search(r"«[^»]+»", voix):
        return None
    if not voix_homme(persos[orateur_de(persos)][1]):
        return None
    segs, i = [], 0
    lettre = re.compile(r"[^\W_]")
    for m in re.finditer(r"«\s*(.+?)\s*»", voix):
        avant = voix[i:m.start()].strip()
        if lettre.search(avant):
            segs.append({"texte": avant, "homme": False})
        segs.append({"texte": m.group(1), "homme": True})
        i = m.end()
    fin = voix[i:].strip()
    if lettre.search(fin):
        segs.append({"texte": fin, "homme": False})
    return segs


class Scene:
    def __init__(self, slide, n_slide, specs, final, duree, mesure, info_voix=None, appel=APPELS[0], decors=None):
        self.appel = appel
        self.decors = decors
        self.decor = decors_mod.trouver(decors, slide.get("lieu"))
        if slide.get("lieu") and not self.decor:
            print(f"⚠️  « {slide['etiquette']} » : décor « {slide['lieu']} » inconnu, scène sans décor.", file=sys.stderr)
        self.slide, self.final, self.duree = slide, final, duree
        self.label = typo_fr(slide["etiquette"] or "").upper()
        self.ref = typo_ref(slide["ref"] or "")
        voix = slide.get("voix") or ""
        persos = [(p, specs[p["id"]]) for p in slide["persos"] if p["id"] in specs]
        if len(persos) > 3:
            print(f"⚠️  « {slide['etiquette']} » : 3 personnages maximum par scène, "
                  f"{', '.join(p['id'] for p, _ in persos[3:])} ignoré(s).", file=sys.stderr)
            persos = persos[:3]
        self.persos = persos

        # bulles : citations « … » de la voix, dites par le personnage qui réagit
        citations = re.findall(r"«\s*(.+?)\s*»", voix) if persos else []
        orateur = orateur_de(persos)
        self.bulles = [(f"« {typo_fr(c)} »", orateur, 1.3 + 1.9 * k) for k, c in enumerate(citations[:2])]

        # titre (pas de titre quand il y a des bulles : elles prennent la place)
        self.titre, self.taille_titre = [], 82
        if not self.bulles:
            for size in (82, 76, 70, 64, 58, 52):
                lignes = couper_titre(mesure, typo_fr(slide["titre"]), size, 960)
                if len(lignes) <= 2:
                    break
            self.titre, self.taille_titre = lignes[:3], size

        # placement des personnages (repère décalé de −60 px comme le Reel validé)
        n = len(persos)
        if n == 1:
            pos, ech = [(540, 1200)], 1.05
        elif n == 2:
            pos, ech = [(300, 1200), (780, 1200)], 1.0 if not self.bulles else 1.05
        else:
            pos, ech = [(250, 1200), (540, 1110), (830, 1200)], 0.82
        self.places = []
        t0 = 0.9 if self.titre else 0.2
        for i, ((p, sp), (x, y)) in enumerate(zip(persos, pos)):
            if sp["mouvement"]["type"] == "flotte" and n <= 2:
                y -= 50
            self.places.append((x, y, ech, t0 + 0.4 * i))

        # sous-titres : la phrase FR la plus courte et sa traduction
        # (2 lignes max chacune, sinon pas de sous-titres : ils mordraient sur la référence)
        fr, en = phrases(typo_fr(slide["fr"])), phrases(typo_en(slide["en"]))
        self.sous_titres = ("", "")
        if len(fr) == len(en) and fr:
            k = min(range(len(fr)), key=lambda i: len(fr[i]))
            if nb_lignes(mesure, fr[k], SERIF, 44, 860) <= 2 and nb_lignes(mesure, en[k], SERIF, 34, 860, italic=True) <= 2:
                self.sous_titres = (fr[k], en[k])
        fin_bulles = self.bulles[-1][2] + 0.7 if self.bulles else 0
        self.t_sous_titres = max(2.4 if self.titre else 1.8, fin_bulles)

        # qui parle et quand (temps réel) : seulement celui qui dit les citations « … », et seulement
        # pendant elles. Le récit de la narratrice ne fait bouger aucune bouche.
        self.parole = None
        iv = info_voix
        if iv and persos and iv.get("env") and self.bulles:
            if iv.get("citation"):
                plages = iv["citation"]  # voix générée par morceaux : moments exacts
            else:
                # une seule voix : moments estimés d'après la place de chaque citation dans le texte
                L = len(iv["texte"])
                plages = [(iv["duree"] * m.start() / L, iv["duree"] * m.end() / L)
                          for m in re.finditer(r"«[^»]*»", iv["texte"])]
            self.parole = {"qui": orateur, "plages": [(DEBUT_VOIX + a, DEBUT_VOIX + b) for a, b in plages],
                           "env": iv["env"]}

    def bouche(self, i, tr):
        p = self.parole
        if not p or p["qui"] != i or tr is None or not any(a <= tr <= b for a, b in p["plages"]):
            return None
        k = int(math.floor((tr - DEBUT_VOIX) * 30))
        return p["env"][k] if 0 <= k < len(p["env"]) else 0

    def humeur(self, i, t):
        p, _ = self.persos[i]
        for (_, k, debut) in self.bulles:
            if k == i:
                return p["humeur"] if t > debut else "neutre"
        return p["humeur"]

    def dessiner(self, ctx, t, tr=None):
        chrome(ctx, self.label, t, self.ref)
        if self.decor:
            decors_mod.dessiner_decor(ctx, self.decors, self.decor, t)
        if self.final:
            g = prog(t, 0.0, 1.2)
            if g > 0:
                gr = cairo.RadialGradient(W / 2, 940, 40, W / 2, 940, 520)
                gr.add_color_stop_rgba(0, 1, 0.92, 0.70, 0.5 * g); gr.add_color_stop_rgba(1, 1, 0.92, 0.70, 0)
                ctx.set_source(gr); ctx.paint()
        size = self.taille_titre
        for i, ligne in enumerate(self.titre):
            fade_text(ctx, t, 0.1 + 0.6 * i, ligne, W / 2, 455 + i * size * 1.28, SERIF, size, BROWN, bold=True, maxw=1000)

        ctx.save(); ctx.translate(0, -60)
        for i, ((p, sp), (x, y, s, debut)) in enumerate(zip(self.persos, self.places)):
            pop(ctx, t, debut, x, y, _perso, sp, s, t, humeur=self.humeur(i, t), bouche=self.bouche(i, tr))
        if self.decor:
            ctx.save(); ctx.translate(0, 60); decors_mod.dessiner_devant(ctx, self.decors, self.decor, t); ctx.restore()
        if len(self.persos) == 2 and self.titre and not self.final:
            p = prog(t, 0.9, 0.6)
            if p > 0 and any(pp["humeur"] != "neutre" for pp, _ in self.persos):
                ctx.set_source_rgba(*LINE, p); ctx.set_line_width(3)
                ctx.move_to(W / 2, 760); ctx.line_to(W / 2, 760 + 450 * ease_out(p)); ctx.stroke()
        for i, ((p, sp), (x, y, s, debut)) in enumerate(zip(self.persos, self.places)):
            h = self.humeur(i, t)
            if h == "neutre":
                continue
            haut = _tete_haut(sp, y, s)
            sx = min(980, x + 130) if x < W / 2 else min(980, x + 120)
            d = debut + 1.0 if not self.bulles else next((b[2] for b in self.bulles if b[1] == i), debut) + 0.2
            if h == "doute":
                big_symbol(ctx, t, d, "?", sx, haut + 10, 85)
            elif h == "surprise":
                big_symbol(ctx, t, d, "!", sx, haut + 10, 85)
            else:  # joie, priere
                for k, (hx, hy) in enumerate([(sx, haut + 130), (sx + 60, haut + 50), (sx - 25, haut)]):
                    pk = prog(t, d + k * 0.25, 0.5)
                    if pk > 0:
                        heart(ctx, min(1000, hx), hy - max(0, t - d) * 10, 1.4 * ease_back(pk), HEART, pk * 0.9)
        for texte, k, debut in self.bulles:
            x, y, s, _ = self.places[k]
            cx = min(max(x + (70 if x < W / 2 else -50), 330), 750)
            cy = 560 + 80 * self.bulles.index((texte, k, debut))
            bubble(ctx, t, debut, texte, cx, cy, x, _tete_haut(self.persos[k][1], y, s) - 30, w=520, italic=True)
        if self.final:
            sparkles(ctx, t, [(170, 720, 26), (920, 700, 30), (330, 860, 18), (760, 830, 20),
                              (540, 650, 22), (980, 950, 16), (110, 980, 18)], 1.0)
        ctx.restore()

        if self.sous_titres[0]:
            captions(ctx, t, self.t_sous_titres, *self.sous_titres)
        if self.final:
            p = prog(t, self.t_sous_titres + 1.8, 0.6)
            if p > 0:
                lignes = lignes_appel(ctx, self.appel)
                larg = max([600] + [ctx.text_extents(l).x_advance + 90 for l in lignes])
                h = 74 + (len(lignes) - 1) * 40
                ctx.save(); rrect(ctx, W / 2 - larg / 2, 1580 + (1 - p) * 20, larg, h, 37)
                ctx.set_source_rgba(*BROWN, p); ctx.fill(); ctx.restore()
                ctext(ctx, "\n".join(lignes), W / 2, 1628 + (1 - p) * 20, SANS, 30, BG, alpha=p, maxw=900, lh=40 / 30)


# ---------- plan du Reel ----------
def duree_audio(chemin):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", chemin],
                         capture_output=True, text=True, check=True).stdout
    return float(json.loads(out)["format"]["duration"])


def preparer(bloc_path, voix, sortie_dir="reel/out"):
    with open(bloc_path, encoding="utf-8") as f:
        etude = parse_bloc(f.read())
    specs, nouveaux = {}, []
    descriptions = {p["id"]: p for p in etude["personnages"]}
    ids = {p["id"] for s in etude["slides"] for p in s["persos"]}
    for id_ in sorted(ids):
        d = descriptions.get(id_, {"id": id_, "nom": id_.capitalize(), "type": "homme"})
        specs[id_], neuf = personnages.obtenir(d)
        if neuf:
            nouveaux.append(id_)

    # une scène par slide qui a une voix ou des personnages (sinon elle n'apporte rien en vidéo)
    gardees = [s for s in etude["slides"] if (s.get("voix") or "").strip() or s["persos"]]
    avec_voix = [s for s in gardees if (s.get("voix") or "").strip()]
    if voix and len(voix) != len(avec_voix):
        raise SystemExit(f"Il faut {len(avec_voix)} fichiers voix (un par slide avec VOIX), j'en ai {len(voix)}.")
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, 10, 10)
    mesure = cairo.Context(surf)
    decors_data = decors_mod.charger()
    scenes, pistes, debut, k = [], [], 0.0, 0
    for i, s in enumerate(gardees):
        v = None
        if (s.get("voix") or "").strip() and voix:
            v = accelerer(voix[k]); k += 1
        duree = max(MINIMUM, duree_audio(v) + MARGE_VOIX if v else 0)
        if i == len(gardees) - 1:
            duree += BONUS_FINAL
        duree = round(duree * FPS) / FPS
        info = {"duree": duree_audio(v), "env": enveloppe_mp3(v), "texte": s.get("voix") or ""} if v else None
        if v and os.path.exists(os.path.splitext(voix[k - 1])[0] + ".json"):
            # moment de la parole d'homme (mesuré avant accélération)
            plages = json.load(open(os.path.splitext(voix[k - 1])[0] + ".json"))["citation"]
            info["citation"] = [(a / VITESSE, b / VITESSE) for a, b in plages]
        scenes.append(Scene(s, len(gardees), specs, i == len(gardees) - 1, duree, mesure, info, appel_partage(etude),
                            decors_data))
        if v:
            pistes.append((v, debut + DEBUT_VOIX))
        debut += duree
    return etude, scenes, pistes, nouveaux


# ---------- rendu ----------
PLAN = None


def _init(bloc_path, voix):
    global PLAN
    os.chdir(RACINE)
    PLAN = preparer(bloc_path, voix)


def frame(scenes, i, t):
    sc = scenes[i]
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    ctx = cairo.Context(surf)
    ctx.set_source_rgb(*BG); ctx.paint()
    rrect(ctx, 50, 50, W - 100, H - 100, 14)
    ctx.set_source_rgb(*LINE); ctx.set_line_width(3); ctx.stroke()
    ctx.push_group()
    sc.dessiner(ctx, t * SLOW, t)
    ctx.pop_group_to_source()
    a = 1.0
    if i > 0: a = min(a, t / FONDU)
    if i < len(scenes) - 1: a = min(a, (sc.duree - t) / FONDU)
    ctx.paint_with_alpha(clamp(a))
    surf.flush()
    return surf


def render_scene(i):
    scenes = PLAN[1]
    n = round(scenes[i].duree * FPS)
    tmp, out = f"reel/out/s{i}.tmp.mp4", f"reel/out/s{i}.mp4"
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgra",
                          "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-crf", "18",
                          "-preset", "veryfast", "-pix_fmt", "yuv420p", tmp], stdin=subprocess.PIPE)
    for k in range(n):
        p.stdin.write(bytes(frame(scenes, i, k / FPS).get_data()))
    p.stdin.close()
    if p.wait() != 0:
        raise RuntimeError(f"ffmpeg a échoué pour la scène {i + 1}")
    os.replace(tmp, out)
    return i


def assembler(scenes, pistes, sortie):
    with open("reel/out/list.txt", "w") as f:
        for i in range(len(scenes)):
            f.write(f"file 's{i}.mp4'\n")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", "reel/out/list.txt",
                    "-c", "copy", "reel/out/video.mp4"], check=True)
    total = sum(s.duree for s in scenes)
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", "reel/out/video.mp4"]
    for chemin, _ in pistes:
        cmd += ["-i", chemin]
    if pistes:
        parts = [f"[{k + 1}:a]aresample=48000,adelay={int(d * 1000)}:all=1[a{k}]" for k, (_, d) in enumerate(pistes)]
        mix = "".join(f"[a{k}]" for k in range(len(pistes)))
        filt = ";".join(parts) + f";{mix}amix=inputs={len(pistes)}:normalize=0,apad," \
               f"loudnorm=I={LUFS}:TP=-1.5:LRA=11,aresample=48000[a]"
        cmd += ["-filter_complex", filt, "-map", "0:v", "-map", "[a]", "-c:a", "aac", "-b:a", "160k"]  # 192k : l’encodeur AAC de ffmpeg 9.1 se fige sur certains mixages
    else:
        cmd += ["-map", "0:v"]
    cmd += ["-c:v", "copy", "-t", f"{total:.3f}", "-movflags", "+faststart", sortie]
    subprocess.run(cmd, check=True)


# ---------- voix ElevenLabs ----------
BRIAN = "nPczCjzI2devNBz1zQrb"  # voix d'homme fournie par ElevenLabs, même défaut que l'appli
BLANC_MORCEAUX = 0.15            # silence entre récit et paroles d'homme (après accélération), comme audio.js


def _tts(cle, voice_id, texte, chemin):
    corps = json.dumps({"text": texte, "model_id": MODELE_VOIX, "voice_settings": REGLAGES_VOIX}).encode()
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}", data=corps,
                                 headers={"xi-api-key": cle, "Content-Type": "application/json",
                                          "Accept": "audio/mpeg"})
    with urllib.request.urlopen(req) as r, open(chemin, "wb") as f:
        f.write(r.read())
    return chemin


def voix_elevenlabs(etude, dossier):
    """Génère une voix par slide qui a une VOIX. Les paroles « … » d'un homme sont lues par la voix d'homme
    (ELEVENLABS_VOICE_ID_HOMME, sinon une voix du compte dont le nom contient « homme », sinon Brian ;
    « aucune » pour tout lire avec la narratrice) : la voix de la slide devient alors voix_k.wav, et
    voix_k.json donne le moment de la citation."""
    cle = os.environ.get("ELEVENLABS_API_KEY")
    if not cle:
        raise SystemExit("Pas de voix fournies et la variable ELEVENLABS_API_KEY n'est pas définie.")
    req = urllib.request.Request("https://api.elevenlabs.io/v1/voices", headers={"xi-api-key": cle})
    voices = json.load(urllib.request.urlopen(req))["voices"]
    voice_id = os.environ.get("ELEVENLABS_VOICE_ID")
    if not voice_id:
        voice_id = next((v["voice_id"] for v in voices if v["name"].lower().startswith("lise")), None)
        if not voice_id:
            raise SystemExit("Voix « Lise » introuvable dans ton compte ElevenLabs : ajoute-la à tes voix "
                             "ou définis ELEVENLABS_VOICE_ID.")
    homme = os.environ.get("ELEVENLABS_VOICE_ID_HOMME") or next(
        (v["voice_id"] for v in voices if "homme" in v["name"].lower()),
        BRIAN if any(v["voice_id"] == BRIAN for v in voices) else "aucune")
    if homme == "aucune":
        homme = None
    specs = {}
    descriptions = {p["id"]: p for p in etude["personnages"]}
    for id_ in {p["id"] for s in etude["slides"] for p in s["persos"]}:
        specs[id_], _ = personnages.obtenir(descriptions.get(id_, {"id": id_, "nom": id_.capitalize(), "type": "homme"}))
    os.makedirs(dossier, exist_ok=True)
    for f in glob.glob(os.path.join(dossier, "voix_*")):
        os.remove(f)
    chemins = []
    for k, s in enumerate([s for s in etude["slides"] if (s.get("voix") or "").strip()]):
        segs = segments_voix(s, specs) if homme else None
        if not segs:
            chemins.append(_tts(cle, voice_id, s["voix"], os.path.join(dossier, f"voix_{k + 1}.mp3")))
            continue
        morceaux = [_tts(cle, homme if sg["homme"] else voice_id, sg["texte"],
                         os.path.join(dossier, f"voix_{k + 1}_{j + 1}.mp3")) for j, sg in enumerate(segs)]
        # recollage avec un court silence (allongé de VITESSE : il retrouve BLANC_MORCEAUX après accélération)
        blanc = BLANC_MORCEAUX * VITESSE
        bornes, t = [], 0.0
        for m in morceaux:
            d = duree_audio(m)
            bornes.append((t, t + d))
            t += d + blanc
        entrees, filtres, n = [], [], 0
        for j, m in enumerate(morceaux):
            entrees += ["-i", m]
            filtres.append(f"[{j}:a]aresample=48000,aformat=channel_layouts=mono[m{j}]")
        chaine = ""
        for j in range(len(morceaux)):
            chaine += f"[m{j}]"
            if j < len(morceaux) - 1:
                filtres.append(f"aevalsrc=0:c=mono:s=48000:d={blanc:.4f}[b{j}]")
                chaine += f"[b{j}]"
            n += 2 if j < len(morceaux) - 1 else 1
        filtres.append(f"{chaine}concat=n={n}:v=0:a=1[a]")
        chemin = os.path.join(dossier, f"voix_{k + 1}.wav")
        subprocess.run(["ffmpeg", "-y", "-v", "error", *entrees, "-filter_complex", ";".join(filtres),
                        "-map", "[a]", "-c:a", "pcm_f32le", chemin], check=True)
        h = [b for b, sg in zip(bornes, segs) if sg["homme"]]
        with open(os.path.join(dossier, f"voix_{k + 1}.json"), "w") as f:
            json.dump({"citation": h}, f)
        chemins.append(chemin)
    return chemins


def voix_a_cote(bloc_path):
    base = re.sub(r"_bloc$", "", os.path.splitext(bloc_path)[0])
    trouvees = glob.glob(f"{base}_voix_*.mp3")
    return sorted(trouvees, key=lambda p: int(re.search(r"_voix_(\d+)\.mp3$", p).group(1)))


def verifier_polices():
    if platform.system() != "Darwin":
        return
    dossiers = [os.path.expanduser("~/Library/Fonts"), "/Library/Fonts"]
    if not any(os.path.exists(os.path.join(d, "DejaVuSerif.ttf")) for d in dossiers):
        print("⚠️  Polices DejaVu non installées : copie public/fonts/*.ttf dans ~/Library/Fonts.", file=sys.stderr)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("bloc")
    ap.add_argument("--voix", nargs="*", help="MP3 dans l'ordre des slides qui ont une VOIX")
    ap.add_argument("--elevenlabs", action="store_true", help="générer les voix avec ElevenLabs")
    ap.add_argument("--sortie", help="chemin du MP4 (défaut : reels/AAAA-MM-JJ_<livre>.mp4)")
    ap.add_argument("--apercu", nargs="*", help="scène@seconde (scène numérotée à partir de 1)")
    ap.add_argument("--processus", type=int, default=2)
    a = ap.parse_args()

    os.chdir(RACINE)
    verifier_polices()
    os.makedirs("reel/out", exist_ok=True)
    bloc_path = os.path.relpath(os.path.abspath(a.bloc), RACINE) if os.path.exists(a.bloc) else a.bloc
    with open(bloc_path, encoding="utf-8") as f:
        etude = parse_bloc(f.read())

    if a.voix:
        voix = a.voix
    elif a.elevenlabs:
        voix = voix_elevenlabs(etude, "reel/out/voix")
    else:
        voix = voix_a_cote(bloc_path)
    etude, scenes, pistes, nouveaux = preparer(bloc_path, voix)
    for id_ in nouveaux:
        print(f"Nouveau personnage créé : personnages/{id_}.json")
    print(f"{len(scenes)} scènes : " + ", ".join(f"{s.duree:.1f} s" for s in scenes)
          + f" — total {sum(s.duree for s in scenes):.1f} s, {len(pistes)} voix")

    if a.apercu is not None:
        for spec in a.apercu:
            i, t = spec.split("@")
            chemin = f"reel/out/apercu_{i}_{t}.png"
            frame(scenes, int(i) - 1, float(t)).write_to_png(chemin)
            print(chemin)
        return

    with get_context("spawn").Pool(a.processus, initializer=_init, initargs=(bloc_path, voix)) as pool:
        pool.map(render_scene, range(len(scenes)))
    sortie = a.sortie or f"reels/{datetime.date.today():%Y-%m-%d}_{slug(etude['livre'])}.mp4"
    os.makedirs(os.path.dirname(sortie) or ".", exist_ok=True)
    assembler(scenes, pistes, sortie)
    print(f"Reel prêt : {sortie}")


if __name__ == "__main__":
    main()
