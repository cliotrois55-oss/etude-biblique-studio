"""Les personnages à pièces (personnages/*.json) doivent être identiques au pixel près
à ceux dessinés à la main dans reel/reel_luc1.py.  Lancer : python3 tests/test_personnages.py"""
import os
import sys

import cairo

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RACINE, "reel"))
import reel_luc1 as ancien  # noqa: E402
import personnages  # noqa: E402

CAS = [
    ("zacharie", ancien.zacharie, "neutre", {}),
    ("zacharie", ancien.zacharie, "doute", {"mood": "doubt"}),
    ("marie", ancien.marie, "neutre", {}),
    ("marie", ancien.marie, "priere", {"mood": "yes"}),
    ("gabriel", ancien.gabriel, "neutre", {}),
]


def rendu(fn):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, 700, 800)
    c = cairo.Context(s)
    c.set_source_rgb(*ancien.BG); c.paint()
    fn(c)
    s.flush()
    return bytes(s.get_data())


def main():
    echecs = 0
    for id_, fn_ancien, humeur, kw in CAS:
        spec = personnages.charger(id_)
        for t in (0.0, 0.7, 1.9, 3.31):
            for s in (1.0, 0.82):
                a = rendu(lambda c: fn_ancien(c, 350, 700, s, t, **kw))
                b = rendu(lambda c: personnages.dessiner(c, spec, 350, 700, s, t, humeur=humeur))
                if a != b:
                    diff = sum(1 for i in range(0, len(a), 4) if a[i:i + 4] != b[i:i + 4])
                    print(f"✗ {id_} ({humeur}) t={t} s={s} : {diff} pixels différents")
                    echecs += 1
        print(f"{'✓' if not echecs else '·'} {id_} ({humeur})")
    print("RÉUSSI" if not echecs else f"ÉCHEC ({echecs})")
    return 1 if echecs else 0


if __name__ == "__main__":
    sys.exit(main())
