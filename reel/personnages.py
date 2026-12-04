"""Personnages chibi assemblés à partir de pièces.

Chaque personnage est décrit par un fichier JSON dans personnages/<id>.json (corps, robe, tête,
barbe, cheveux, coiffe, ailes, auréole…). Zacharie, Marie et Gabriel reproduisent exactement les
dessins de reel_luc1.py. Un personnage inconnu est fabriqué depuis sa ligne PERSO du bloc
(depuis_description), dans le même style, puis enregistré dans personnages/ pour resservir.
"""
import json
import math
import os
import re
import unicodedata

import cairo

from dessin import (BROWN, GOLD, SKIN, VEIL, WHITE, arms, cheeks, ellipse, eyes,
                    fill_stroke, robe, shadow, smile)

GENERATEUR = 6  # même version que public/js/reel/personnages.js
DOSSIER = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "personnages")

# Humeurs du bloc : neutre, doute, joie, priere, surprise
HUMEURS = {"neutre", "doute", "joie", "priere", "surprise"}


# ---------- pièces ----------
def p_lueur(ctx, glow=1.0):
    g = cairo.RadialGradient(0, -200, 20, 0, -200, 330)
    g.add_color_stop_rgba(0, 1, 0.93, 0.70, 0.55 * glow)
    g.add_color_stop_rgba(1, 1, 0.93, 0.70, 0)
    ctx.set_source(g); ctx.arc(0, -200, 330, 0, 2 * math.pi); ctx.fill()


def p_ailes(ctx, t, couleur, contour):
    flap = math.sin(t * 5) * 0.12
    for side in (-1, 1):
        ctx.save(); ctx.translate(side * 50, -130); ctx.rotate(side * (0.55 + flap))
        ctx.move_to(0, 0)
        ctx.curve_to(side * 40, -120, side * 150, -110, side * 140, -20)
        ctx.curve_to(side * 130, 20, side * 110, 30, side * 95, 25)
        ctx.curve_to(side * 90, 55, side * 60, 60, side * 50, 45)
        ctx.curve_to(side * 40, 70, side * 15, 60, 0, 0)
        fill_stroke(ctx, couleur, contour, 4)
        ctx.restore()


def p_voile_arriere(ctx, hy, couleur):
    ctx.move_to(-105, hy - 10)
    ctx.curve_to(-110, hy - 140, 110, hy - 140, 105, hy - 10)
    ctx.curve_to(115, hy + 120, 120, -40, 95, -60)
    ctx.line_to(-95, -60)
    ctx.curve_to(-120, -40, -115, hy + 120, -105, hy - 10)
    fill_stroke(ctx, couleur)


def p_capuche_arriere(ctx, hy, couleur):
    """Capuche d'homme : entoure la tête et s'arrête aux épaules (contrairement au voile)."""
    ctx.move_to(-104, hy + 20)
    ctx.curve_to(-112, hy - 140, 112, hy - 140, 104, hy + 20)
    ctx.curve_to(106, hy + 70, 96, hy + 100, 70, hy + 104)
    ctx.line_to(-70, hy + 104)
    ctx.curve_to(-96, hy + 100, -106, hy + 70, -104, hy + 20)
    fill_stroke(ctx, couleur)


def p_ceinture(ctx, c):
    ctx.set_source_rgb(*c["couleur"])
    if c["type"] == "bande":
        ctx.rectangle(*c["rect"]); ctx.fill()
    else:  # ligne
        ctx.set_line_width(c["epaisseur"])
        ctx.move_to(-c["demi"], c["y"]); ctx.line_to(c["demi"], c["y"]); ctx.stroke()


def p_echarpe(ctx, couleur):
    """Écharpe en travers de la robe, de l'épaule gauche à la hanche droite (Jésus)."""
    ctx.move_to(-55, -150); ctx.line_to(-25, -165)
    ctx.curve_to(10, -130, 50, -85, 84, -58); ctx.line_to(84, -30)
    ctx.curve_to(45, -60, 0, -105, -55, -150); ctx.close_path()
    fill_stroke(ctx, couleur)


# Visage dans l'ombre (Satan) : pas de traits, seulement deux reflets pâles sous la capuche.
OMBRE_VISAGE = (0.22, 0.19, 0.23)


def p_yeux_ombre(ctx, y, ecart):
    ctx.set_source_rgba(0.93, 0.80, 0.45, 0.9)
    for dx in (-ecart, ecart):
        ellipse(ctx, dx, y, 10, 4); ctx.fill()


def p_mains_jointes(ctx):
    ctx.save(); ctx.translate(0, -112); ellipse(ctx, 0, 0, 26, 34)
    fill_stroke(ctx, SKIN); ctx.restore()


def p_baton(ctx, h):
    ctx.set_source_rgb(0.55, 0.40, 0.28); ctx.set_line_width(12); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.move_to(118, 0); ctx.line_to(118, -h - 70); ctx.stroke()
    ctx.arc(100, -h - 70, 18, -math.pi, 0); ctx.stroke()


# ---------- objets tenus (dessinés devant le corps, après les bras) ----------
PARCHEMIN = (0.96, 0.92, 0.80)


def p_rouleau(ctx, h):
    """Rouleau de parchemin tenu devant la poitrine (prophètes, scribes, apôtres)."""
    y = -h * 0.62
    ctx.rectangle(-34, y - 12, 68, 24); fill_stroke(ctx, PARCHEMIN, BROWN, 3)
    for dx in (-38, 38):
        ellipse(ctx, dx, y, 9, 15); fill_stroke(ctx, (0.88, 0.80, 0.62), BROWN, 3)


def p_harpe(ctx, h):
    """Petite harpe (lyre) tenue sur le côté (David)."""
    x0, y0 = -112, -h * 0.40
    ctx.move_to(x0 - 24, y0 - 70); ctx.curve_to(x0 - 30, y0 + 10, x0 + 30, y0 + 10, x0 + 24, y0 - 70)
    ctx.set_source_rgb(*GOLD); ctx.set_line_width(9); ctx.set_line_cap(cairo.LINE_CAP_ROUND); ctx.stroke()
    ctx.move_to(x0 - 26, y0 - 66); ctx.line_to(x0 + 26, y0 - 66); ctx.stroke()
    ctx.set_source_rgb(*BROWN); ctx.set_line_width(2)
    for dx in (-12, 0, 12):
        ctx.move_to(x0 + dx, y0 - 64); ctx.line_to(x0 + dx, y0 - 8); ctx.stroke()


def p_lampe(ctx, h, t):
    """Lampe à huile allumée, tenue dans la main droite (parabole des dix vierges)."""
    x0, y0 = 92, -h * 0.30
    ellipse(ctx, x0, y0, 26, 12); fill_stroke(ctx, (0.80, 0.52, 0.32), BROWN, 3)
    fl = 1 + 0.08 * math.sin(t * 9)
    ctx.move_to(x0 + 18, y0 - 8)
    ctx.curve_to(x0 + 8, y0 - 26 * fl, x0 + 22, y0 - 40 * fl, x0 + 24, y0 - 46 * fl)
    ctx.curve_to(x0 + 34, y0 - 30 * fl, x0 + 32, y0 - 16, x0 + 18, y0 - 8)
    ctx.set_source_rgb(0.98, 0.75, 0.30); ctx.fill()


def p_coffret(ctx, h):
    """Coffret doré offert (mages)."""
    y = -h * 0.62
    ctx.rectangle(-30, y - 20, 60, 42); fill_stroke(ctx, GOLD, BROWN, 3)
    ctx.set_source_rgb(0.78, 0.38, 0.34); ctx.rectangle(-5, y - 20, 10, 42); ctx.fill()
    ctx.rectangle(-30, y - 2, 60, 8); ctx.fill()


def p_casque(ctx, hy, couleur):
    """Casque de soldat avec cimier rouge (soldats, centurion, Goliath)."""
    ctx.move_to(-92, hy - 10)
    ctx.curve_to(-96, hy - 140, 96, hy - 140, 92, hy - 10)
    ctx.curve_to(60, hy - 40, -60, hy - 40, -92, hy - 10)
    fill_stroke(ctx, couleur)
    ctx.move_to(-30, hy - 108); ctx.curve_to(-20, hy - 170, 40, hy - 170, 48, hy - 104)
    ctx.set_source_rgb(0.78, 0.30, 0.28); ctx.set_line_width(20); ctx.set_line_cap(cairo.LINE_CAP_ROUND); ctx.stroke()


def p_boucles_arriere(ctx, hy, couleur):
    ctx.set_source_rgb(*couleur)
    for cx, cy, r in [(-70, -30, 32), (70, -30, 32), (-50, -70, 36), (50, -70, 36), (0, -85, 40), (-80, 5, 26), (80, 5, 26)]:
        ctx.arc(cx, hy + cy, r, 0, 2 * math.pi); ctx.fill()


def p_boucles_avant(ctx, hy, couleur):
    ctx.set_source_rgb(*couleur)
    ellipse(ctx, -25, hy - 62, 45, 26); ctx.fill(); ellipse(ctx, 28, hy - 60, 42, 24); ctx.fill()


def p_cheveux_longs_arriere(ctx, hy, couleur):
    ctx.move_to(-88, hy - 10)
    ctx.curve_to(-100, hy - 110, 100, hy - 110, 88, hy - 10)
    ctx.curve_to(100, hy + 70, 95, hy + 120, 70, hy + 130)
    ctx.line_to(-70, hy + 130)
    ctx.curve_to(-95, hy + 120, -100, hy + 70, -88, hy - 10)
    fill_stroke(ctx, couleur)


def p_frange(ctx, hy, couleur):
    ctx.set_source_rgb(*couleur)
    ctx.move_to(-78, hy - 10); ctx.curve_to(-70, hy - 80, 70, hy - 80, 78, hy - 10)
    ctx.curve_to(40, hy - 50, -40, hy - 50, -78, hy - 10); ctx.fill()


def p_cheveux_courts(ctx, hy, rx, ry, couleur):
    """Cheveux courts pour une tête nue : casque de cheveux sur le haut du crâne, petite frange."""
    ctx.move_to(-rx - 2, hy + 4)
    ctx.curve_to(-rx - 10, hy - ry - 28, rx + 10, hy - ry - 28, rx + 2, hy + 4)
    ctx.curve_to(rx * 0.6, hy - 34, rx * 0.25, hy - 58, 0, hy - 44)
    ctx.curve_to(-rx * 0.25, hy - 58, -rx * 0.6, hy - 34, -rx - 2, hy + 4)
    ctx.close_path()
    fill_stroke(ctx, couleur)


def p_barbe(ctx, hy, couleur, contour, courte=False):
    b = 0.68 if courte else 1  # barbe courte : s'arrête au menton
    ctx.move_to(-78, hy + 5)
    ctx.curve_to(-85, hy + 120 * b, -30, hy + 160 * b, 0, hy + 165 * b)
    ctx.curve_to(30, hy + 160 * b, 85, hy + 120 * b, 78, hy + 5)
    ctx.curve_to(50, hy + 50, -50, hy + 50, -78, hy + 5)
    fill_stroke(ctx, couleur, contour, 3)


def p_moustache(ctx, hy, couleur):
    ctx.set_source_rgb(*couleur)
    ellipse(ctx, -20, hy + 42, 26, 12); ctx.fill(); ellipse(ctx, 20, hy + 42, 26, 12); ctx.fill()


def p_turban(ctx, hy, couleur, bande):
    ctx.move_to(-88, hy - 30)
    ctx.curve_to(-95, hy - 135, 95, hy - 135, 88, hy - 30)
    ctx.curve_to(40, hy - 50, -40, hy - 50, -88, hy - 30)
    fill_stroke(ctx, couleur)
    if bande:
        ctx.set_source_rgb(*bande); ctx.set_line_width(10)
        ctx.move_to(-84, hy - 52); ctx.curve_to(-30, hy - 70, 30, hy - 70, 84, hy - 52); ctx.stroke()


def p_voile_avant(ctx, hy, couleur):
    ctx.set_source_rgb(*couleur)
    ctx.move_to(-96, hy + 10); ctx.curve_to(-100, hy - 120, 100, hy - 120, 96, hy + 10)
    ctx.curve_to(90, hy - 70, -90, hy - 70, -96, hy + 10); ctx.fill_preserve()
    ctx.set_source_rgb(*BROWN); ctx.set_line_width(4); ctx.stroke()


def p_couronne(ctx, hy, couleur):
    y0 = hy - 62
    ctx.move_to(-62, y0)
    for i, x in enumerate(range(-62, 63, 31)):
        ctx.line_to(x, y0 - (48 if i % 2 == 0 else 22))
    ctx.line_to(62, y0); ctx.close_path()
    fill_stroke(ctx, couleur, BROWN, 4)


def p_sourcils(ctx, hy, couleur, lift):
    ctx.set_source_rgb(*couleur); ctx.set_line_width(7); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.move_to(-48, hy - 22 - lift * 0.3); ctx.line_to(-18, hy - 26 - lift); ctx.stroke()
    ctx.move_to(48, hy - 22 - lift * 0.3); ctx.line_to(18, hy - 26 - lift); ctx.stroke()


def p_bouche_o(ctx, x, y):
    ctx.set_source_rgb(*BROWN); ellipse(ctx, x, y, 9, 12); ctx.fill()


def p_bouche_parle(ctx, x, y, o):
    """Bouche qui parle : o = ouverture de 0 à 1 (suit le volume de la voix)."""
    ry = 3 + 12 * o
    ctx.set_source_rgb(*BROWN); ellipse(ctx, x, y, 12, ry); ctx.fill()
    if o > 0.3:
        ctx.set_source_rgb(0.93, 0.55, 0.55); ellipse(ctx, x, y + ry * 0.45, 7, ry * 0.4); ctx.fill()


def p_aureole(ctx, hy, t):
    ctx.set_source_rgb(*GOLD); ctx.set_line_width(10)
    ellipse(ctx, 0, hy - 125 + math.sin(t * 3) * 4, 60, 16); ctx.stroke()


# ---------- assemblage ----------
def dessiner(ctx, spec, x, y, s, t, humeur="neutre", glow=1.0, bouche=None):
    """Dessine le personnage `spec` pieds au point (x, y), à l'échelle s, au temps t.
    bouche : None (ne parle pas) ou ouverture 0..1 quand le personnage parle."""
    mv = spec["mouvement"]
    s = s * spec.get("echelle", 1.0)
    osc = math.sin(t * mv["vitesse"] + mv.get("phase", 0)) * mv["amplitude"]
    if mv["type"] == "flotte":
        shadow(ctx, x, y + 40 * s, spec["ombre"] * s)
        ctx.save(); ctx.translate(x, y + osc - 30 * s); ctx.scale(s, s)
    else:
        shadow(ctx, x, y, spec["ombre"] * s)
        ctx.save(); ctx.translate(x, y + osc); ctx.scale(s, s)

    tete = spec["tete"]; hy = tete["y"]
    yeux_fermes = spec["yeux"].get("fermes", False) or humeur in spec["yeux"].get("fermes_si", [])

    if spec.get("lueur") and glow > 0:
        p_lueur(ctx, glow)
    if spec.get("ailes"):
        p_ailes(ctx, t, spec["ailes"]["couleur"], spec["ailes"]["contour"])
    cv = spec.get("cheveux")
    if cv and cv["style"] == "longs":
        p_cheveux_longs_arriere(ctx, hy, cv["couleur"])
    coiffe = spec.get("coiffe")
    if coiffe and coiffe["type"] == "voile":
        p_voile_arriere(ctx, hy, coiffe["couleur"])
    elif coiffe and coiffe["type"] == "capuche":
        p_capuche_arriere(ctx, hy, coiffe["couleur"])
    r = spec["robe"]
    robe(ctx, 0, 0, r["haut"], r["bas"], r["h"], r["couleur"])
    if spec.get("ceinture"):
        p_ceinture(ctx, spec["ceinture"])
    if spec.get("echarpe"):
        p_echarpe(ctx, spec["echarpe"]["couleur"])
    if humeur in spec.get("mains_jointes_si", []):
        p_mains_jointes(ctx)
    else:
        arms(ctx, 0, 0, r["h"], spec["bras"]["ecart"], r["couleur"])
    if spec.get("baton"):
        p_baton(ctx, r["h"])

    if cv and cv["style"] == "boucles":
        p_boucles_arriere(ctx, hy, cv["couleur"])
    ombre = spec.get("visage") == "ombre"
    ellipse(ctx, 0, hy, tete["rx"], tete["ry"]); fill_stroke(ctx, OMBRE_VISAGE if ombre else SKIN)
    if cv and cv["style"] == "boucles":
        p_boucles_avant(ctx, hy, cv["couleur"])
    if spec.get("barbe"):
        b = spec["barbe"]
        p_barbe(ctx, hy, b["couleur"], b["contour"], b.get("courte", False))
        p_moustache(ctx, hy, b["moustache"])
    if cv and cv["style"] == "frange":
        p_frange(ctx, hy, cv["couleur"])
    if cv and cv["style"] in ("courts", "longs"):
        p_cheveux_courts(ctx, hy, tete["rx"], tete["ry"], cv["couleur"])
    if coiffe:
        if coiffe["type"] == "turban":
            p_turban(ctx, hy, coiffe["couleur"], coiffe.get("bande"))
        elif coiffe["type"] in ("voile", "capuche"):
            p_voile_avant(ctx, hy, coiffe["couleur"])
        elif coiffe["type"] == "casque":
            p_casque(ctx, hy, coiffe["couleur"])
        elif coiffe["type"] == "couronne":
            p_couronne(ctx, hy, coiffe["couleur"])
    y_ = spec["yeux"]
    if ombre:
        p_yeux_ombre(ctx, hy + y_["dy"], y_["ecart"])
    else:
        eyes(ctx, 0, hy + y_["dy"], y_["ecart"], t, y_.get("graine", 0), closed=yeux_fermes)
    if spec.get("sourcils") and not ombre:
        lift = 10 if humeur in ("doute", "surprise") else 0
        p_sourcils(ctx, hy, spec["sourcils"]["couleur"], lift)
    so = spec.get("sourire")
    if ombre:
        pass  # ni bouche ni joues
    elif bouche is not None and bouche > 0.08:
        p_bouche_parle(ctx, 0, hy + (so["dy"] - 2 if so else 58 if spec.get("barbe") else 44), bouche)
    elif humeur == "surprise":
        p_bouche_o(ctx, 0, hy + (so["dy"] if so else 46) - 2)
    elif so or humeur == "joie":
        so = so or {"dy": 46, "w": 13}
        smile(ctx, 0, hy + so["dy"], so["w"])
    j = spec["joues"]
    if not ombre:
        cheeks(ctx, 0, hy + j["dy"], j["ecart"])
    # objets tenus : dessinés en dernier pour ne pas être cachés par la barbe
    objet = spec.get("objet")
    if objet == "rouleau":
        p_rouleau(ctx, r["h"])
    elif objet == "harpe":
        p_harpe(ctx, r["h"])
    elif objet == "lampe":
        p_lampe(ctx, r["h"], t)
    elif objet == "coffret":
        p_coffret(ctx, r["h"])
    if spec.get("aureole"):
        p_aureole(ctx, hy, t)
    ctx.restore()


# ---------- fabrication depuis la ligne PERSO ----------
COULEURS = {
    "blanc": (0.99, 0.98, 0.95), "blanche": (0.99, 0.98, 0.95),
    "beige": (0.93, 0.89, 0.82), "creme": (0.97, 0.92, 0.85),
    "bleu": VEIL, "bleue": VEIL, "bleu ciel": (0.62, 0.76, 0.88),
    "rouge": (0.78, 0.38, 0.34), "pourpre": (0.56, 0.33, 0.50), "violet": (0.56, 0.33, 0.50), "violette": (0.56, 0.33, 0.50),
    "vert": (0.52, 0.66, 0.50), "verte": (0.52, 0.66, 0.50),
    "brun": (0.62, 0.46, 0.34), "brune": (0.62, 0.46, 0.34), "marron": (0.62, 0.46, 0.34),
    "gris": (0.70, 0.68, 0.65), "grise": (0.70, 0.68, 0.65),
    "noir": (0.30, 0.25, 0.23), "noire": (0.30, 0.25, 0.23),
    "jaune": (0.93, 0.80, 0.45), "dore": GOLD, "doree": GOLD, "or": GOLD,
    "rose": (0.93, 0.70, 0.70), "orange": (0.90, 0.62, 0.38), "ocre": (0.80, 0.62, 0.40),
    # mots vagues que ChatGPT emploie parfois
    "sombre": (0.30, 0.25, 0.23), "fonce": (0.30, 0.25, 0.23), "foncee": (0.30, 0.25, 0.23),
    "clair": (0.97, 0.92, 0.85), "claire": (0.97, 0.92, 0.85),
    "sombres": (0.30, 0.25, 0.23), "noirs": (0.30, 0.25, 0.23), "noires": (0.30, 0.25, 0.23),
}
CHEVEUX = {
    "blanc": (0.97, 0.96, 0.93), "blancs": (0.97, 0.96, 0.93), "blanche": (0.99, 0.98, 0.96),
    "gris": (0.75, 0.72, 0.68), "grise": (0.75, 0.72, 0.68),
    "brun": (0.42, 0.28, 0.20), "bruns": (0.42, 0.28, 0.20), "brune": (0.42, 0.28, 0.20), "chatain": (0.52, 0.36, 0.24), "chatains": (0.52, 0.36, 0.24),
    "noir": (0.22, 0.17, 0.15), "noirs": (0.22, 0.17, 0.15), "noire": (0.22, 0.17, 0.15),
    "blond": (0.93, 0.78, 0.45), "blonds": (0.93, 0.78, 0.45), "blonde": (0.93, 0.78, 0.45),
    "roux": (0.78, 0.45, 0.25), "rousse": (0.78, 0.45, 0.25),
}


def _norm(s):
    s = "".join(c for c in unicodedata.normalize("NFD", s or "") if unicodedata.category(c) != "Mn")
    return s.lower().strip()


def _couleur(texte, table, defaut):
    t = _norm(texte)
    for nom in sorted(table, key=len, reverse=True):
        if re.search(r"\b" + re.escape(nom) + r"\b", t):
            return table[nom]
    return defaut


def _base(type_):
    if type_ == "ange":
        return {
            "mouvement": {"type": "flotte", "vitesse": 2.6, "amplitude": 12}, "ombre": 70, "lueur": True,
            "ailes": {"couleur": WHITE, "contour": (0.86, 0.78, 0.62)},
            "robe": {"haut": 100, "bas": 160, "h": 160, "couleur": WHITE},
            "ceinture": {"type": "ligne", "couleur": GOLD, "y": -12, "demi": 76, "epaisseur": 6},
            "bras": {"ecart": 64}, "tete": {"y": -240, "rx": 85, "ry": 82},
            "yeux": {"dy": 8, "ecart": 30, "fermes": True}, "sourire": {"dy": 46, "w": 14},
            "joues": {"dy": 30, "ecart": 50},
        }
    if type_ in ("femme", "fille"):
        return {
            "mouvement": {"type": "bob", "vitesse": 2.0, "phase": 1, "amplitude": 4}, "ombre": 90,
            "robe": {"haut": 104, "bas": 168, "h": 165, "couleur": COULEURS["creme"]},
            "bras": {"ecart": 66}, "mains_jointes_si": ["priere"], "tete": {"y": -245, "rx": 84, "ry": 82},
            "yeux": {"dy": 10, "ecart": 30, "graine": 1.9, "fermes_si": ["priere"]}, "sourire": {"dy": 48, "w": 13},
            "joues": {"dy": 32, "ecart": 50},
        }
    # homme (et enfant, réduit)
    return {
        "mouvement": {"type": "bob", "vitesse": 2.2, "amplitude": 4}, "ombre": 95,
        "robe": {"haut": 110, "bas": 175, "h": 165, "couleur": COULEURS["beige"]},
        "ceinture": {"type": "bande", "couleur": GOLD, "rect": [-64, -105, 128, 16]},
        "bras": {"ecart": 70}, "mains_jointes_si": ["priere"], "tete": {"y": -250, "rx": 92, "ry": 88},
        "yeux": {"dy": 5, "ecart": 32, "graine": 0.7, "fermes_si": ["priere"]},
        "sourcils": {"couleur": (0.42, 0.30, 0.22)}, "joues": {"dy": 28, "ecart": 52},
    }


def depuis_description(p):
    """Construit un personnage à partir d'une ligne PERSO déjà lue (voir bloc.parse_perso)."""
    type_ = _norm(p.get("type"))
    enfant = type_ in ("enfant", "garcon", "fille", "bebe")
    geant = type_ == "geant"
    spec = _base("ange" if type_ == "ange" else "femme" if type_ in ("femme", "fille") else "homme")
    spec["id"], spec["nom"] = p["id"], p.get("nom") or p["id"]
    spec["description"] = p
    if enfant:
        spec["echelle"] = 0.78
        spec["robe"]["h"] = 150
    if geant:
        spec["echelle"] = 1.22
    age = _norm(p.get("age"))
    cheveux = _norm(p.get("cheveux"))
    coiffe = _norm(p.get("coiffe"))
    vetement = _norm(p.get("vetement"))
    accessoire = _norm(p.get("accessoire"))
    tout = " ".join([cheveux, coiffe, vetement, accessoire])

    defaut_cheveux = CHEVEUX["gris"] if "age" in age or "vieux" in age else CHEVEUX["brun"]
    if "barbe" in cheveux and not enfant:
        cb = _couleur(cheveux, CHEVEUX, defaut_cheveux)
        clair = sum(cb) > 2.4
        spec["barbe"] = {"couleur": cb, "contour": (0.78, 0.74, 0.69) if clair else BROWN,
                         "moustache": tuple(min(1, c * 0.98) for c in cb)}
        if "courte" in cheveux:
            spec["barbe"]["courte"] = True
        if spec.get("sourcils"):
            spec["sourcils"]["couleur"] = (0.75, 0.72, 0.68) if clair else tuple(c * 0.8 for c in cb)
    if "cheveux" in cheveux or "boucl" in cheveux or ("barbe" not in cheveux and cheveux):
        cc = _couleur(cheveux.replace("barbe", ""), CHEVEUX, defaut_cheveux)
        style = "boucles" if "boucl" in cheveux else "longs" if "long" in cheveux else "frange"
        spec["cheveux"] = {"style": style, "couleur": cc}
    if not spec.get("cheveux") and not spec.get("barbe") and type_ != "ange":
        spec["cheveux"] = {"style": "frange", "couleur": defaut_cheveux}

    if "turban" in coiffe:
        spec["coiffe"] = {"type": "turban", "couleur": _couleur(coiffe, COULEURS, COULEURS["blanc"]), "bande": GOLD}
    elif "capuche" in coiffe:
        spec["coiffe"] = {"type": "capuche", "couleur": _couleur(coiffe, COULEURS, COULEURS["brun"])}
        if spec.get("cheveux", {}).get("style") == "longs":
            spec["cheveux"]["style"] = "frange"
    elif "voile" in coiffe or "foulard" in coiffe:
        spec["coiffe"] = {"type": "voile", "couleur": _couleur(coiffe, COULEURS, VEIL)}
        if spec.get("cheveux", {}).get("style") == "longs":
            spec["cheveux"]["style"] = "frange"
    elif "casque" in coiffe:
        spec["coiffe"] = {"type": "casque", "couleur": _couleur(coiffe, COULEURS, (0.72, 0.72, 0.74))}
    elif "couronne" in coiffe:
        spec["coiffe"] = {"type": "couronne", "couleur": _couleur(coiffe, COULEURS, GOLD)}
    if "aureole" in tout:
        spec["aureole"] = True
    # la frange est faite pour dépasser d'un voile : sur une tête nue, ce sont des cheveux courts
    if "yeux fermes" in tout or "aveugle" in tout:
        spec["yeux"]["fermes"] = True
    if spec.get("cheveux", {}).get("style") == "frange" and (not spec.get("coiffe") or spec["coiffe"]["type"] == "couronne"):
        spec["cheveux"]["style"] = "courts"
    # un homme barbu sans coiffe a aussi des cheveux (de la couleur de sa barbe), sauf s'il est « chauve »
    if spec.get("barbe") and not spec.get("cheveux") and (not spec.get("coiffe") or spec["coiffe"]["type"] == "couronne"):
        spec["cheveux"] = {"style": "courts", "couleur": spec["barbe"]["couleur"]}
    if "chauve" in cheveux:
        spec.pop("cheveux", None)
    spec["generateur"] = GENERATEUR

    # « robe blanche, écharpe rouge » : la couleur avant le mot va à la robe, celle d'après à l'écharpe
    mot = next((m for m in ("echarpe", "etole", "manteau") if m in vetement), None)
    if mot:
        i = vetement.index(mot)
        spec["robe"]["couleur"] = _couleur(vetement[:i], COULEURS, spec["robe"]["couleur"])
        spec["echarpe"] = {"couleur": _couleur(vetement[i:], COULEURS, COULEURS["rouge"])}
        spec.pop("ceinture", None)
    else:
        spec["robe"]["couleur"] = _couleur(vetement, COULEURS, spec["robe"]["couleur"])
    if spec.get("ceinture", {}).get("type") == "bande" and spec.get("coiffe", {}).get("type") == "voile":
        spec["ceinture"] = {"type": "bande", "couleur": spec["coiffe"]["couleur"], "rect": [-60, -110, 120, 12]}

    if "ailes" in tout:
        ca = _couleur(tout[tout.index("ailes"):], COULEURS, WHITE)
        spec["ailes"] = {"couleur": ca, "contour": (0.16, 0.14, 0.17) if sum(ca) < 1.5 else (0.86, 0.78, 0.62)}
    # visage dans l'ombre (Satan) : ni lueur, ni cheveux, ni ceinture dorée
    if re.search(r"\bombre\b", tout):  # le mot « ombre » seul, pas « sombre »
        spec["visage"] = "ombre"
        for k in ("lueur", "cheveux", "ceinture", "mains_jointes_si"):
            spec.pop(k, None)
    if "baton" in tout or "houlette" in tout:
        spec["baton"] = True
    for mots, objet in ((("rouleau", "parchemin"), "rouleau"), (("harpe", "lyre"), "harpe"),
                        (("lampe",), "lampe"), (("coffret", "cadeau", "offrande"), "coffret")):
        if any(m in tout.replace("echarpe", "") for m in mots):  # « écharpe » n'est pas une harpe
            spec["objet"] = objet
            break
    return spec


# ---------- enregistrement ----------
def _vers_json(o):
    if isinstance(o, tuple):
        return [round(v, 4) for v in o]
    if isinstance(o, dict):
        return {k: _vers_json(v) for k, v in o.items()}
    if isinstance(o, list):
        return [_vers_json(v) for v in o]
    return o


def charger(id_):
    with open(os.path.join(DOSSIER, f"{id_}.json"), encoding="utf-8") as f:
        return json.load(f)


def enregistrer(spec):
    os.makedirs(DOSSIER, exist_ok=True)
    chemin = os.path.join(DOSSIER, f"{spec['id']}.json")
    with open(chemin, "w", encoding="utf-8") as f:
        json.dump(_vers_json(spec), f, ensure_ascii=False, indent=2)
    return chemin


def obtenir(perso):
    """Charge personnages/<id>.json ; sinon le fabrique depuis la ligne PERSO et l'enregistre."""
    chemin = os.path.join(DOSSIER, f"{perso['id']}.json")
    if os.path.exists(chemin):
        return charger(perso["id"]), False
    spec = depuis_description(perso)
    enregistrer(spec)
    return spec, True
