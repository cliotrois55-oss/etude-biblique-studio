"""Planche de contrôle des décors (moteur Python) + une image par décor pour le test de parité JS.
Lancer : python3 tests/decors_py.py  →  reel/out/decors.png et reel/out/decor_<id>.png"""
import os
import sys

import cairo

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RACINE, "reel"))
import decors as D  # noqa: E402
import personnages as P  # noqa: E402
from dessin import BG, BROWN, SANS, W, ctext  # noqa: E402

T = 1.3  # instant d'animation fixe (les tests JS utilisent le même)


def image(id_, avec_persos=True):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, 1350)
    c = cairo.Context(s)
    c.set_source_rgb(*BG); c.paint()
    D.dessiner_decor(c, D.charger(), id_, T)
    if avec_persos:
        c.save(); c.translate(0, -60)
        P.dessiner(c, P.charger("zacharie"), 300, 1200, 1.0, T)
        P.dessiner(c, P.charger("marie"), 780, 1200, 1.0, T)
        c.restore()
        D.dessiner_devant(c, D.charger(), id_, T)
    s.flush()
    return s


def main():
    os.chdir(RACINE)
    os.makedirs("reel/out", exist_ok=True)
    decors = D.charger()
    ids = list(decors)
    col, lw, lh = 4, 540, 400
    planche = cairo.ImageSurface(cairo.FORMAT_ARGB32, col * lw, ((len(ids) + col - 1) // col) * lh)
    pc = cairo.Context(planche)
    pc.set_source_rgb(1, 1, 1); pc.paint()
    for k, id_ in enumerate(ids):
        s = image(id_)
        s.write_to_png(f"reel/out/decor_{id_}.png")
        image(id_, avec_persos=False).write_to_png(f"reel/out/decor_{id_}_seul.png")
        pc.save(); pc.translate((k % col) * lw, (k // col) * lh); pc.scale(0.5, 0.5)
        pc.set_source_surface(s, 0, -600); pc.rectangle(0, 0, W, 700); pc.fill()
        pc.restore()
        ctext(pc, f"{decors[id_]['nom']}  ({id_})", (k % col) * lw + lw / 2, (k // col) * lh + 375, SANS, 20, BROWN, maxw=520)
    planche.write_to_png("reel/out/decors.png")
    print(f"{len(ids)} décors → reel/out/decors.png")


if __name__ == "__main__":
    main()
