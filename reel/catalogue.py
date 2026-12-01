"""Fabrique personnages/<id>.json pour chaque ligne de personnages/catalogue.txt,
plus personnages/index.json (liste pour la galerie de l'appli et la consigne ChatGPT),
et une planche de contrôle reel/out/catalogue.png.

Utilisation (depuis la racine du dépôt) :  python3 reel/catalogue.py
Les personnages dessinés à la main (fichiers JSON sans champ « generateur », comme zacharie.json)
ne sont jamais écrasés.
"""
import json
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)

from bloc import parse_perso  # noqa: E402
import personnages  # noqa: E402

FAITS_MAIN = {"zacharie": "Naissance de Jésus", "marie": "Naissance de Jésus", "gabriel": "Naissance de Jésus"}


def lire_catalogue(chemin):
    rubrique, lignes = "Personnages", []
    for brut in open(chemin, encoding="utf-8"):
        l = brut.strip()
        if l.startswith("## "):
            rubrique = l[3:].strip()
        elif l.startswith("PERSO:"):
            lignes.append((rubrique, parse_perso(l[len("PERSO:"):].strip())))
    return lignes


def main():
    os.chdir(os.path.dirname(ICI))
    index, ecrits = [], 0
    vus = set()
    for rubrique, p in lire_catalogue("personnages/catalogue.txt"):
        if p["id"] in vus:
            raise SystemExit(f"Identifiant en double dans le catalogue : {p['id']}")
        vus.add(p["id"])
        chemin = os.path.join(personnages.DOSSIER, f"{p['id']}.json")
        if os.path.exists(chemin) and "generateur" not in personnages.charger(p["id"]):
            print(f"  {p['id']} : dessiné à la main, gardé tel quel")
        else:
            personnages.enregistrer(personnages.depuis_description(p))
            ecrits += 1
        index.append({"id": p["id"], "nom": p["nom"], "rubrique": rubrique})
    for id_, rubrique in FAITS_MAIN.items():
        if id_ not in vus:
            index.append({"id": id_, "nom": personnages.charger(id_)["nom"], "rubrique": rubrique})
    ordre = []
    for e in index:
        if e["rubrique"] not in ordre:
            ordre.append(e["rubrique"])
    index.sort(key=lambda e: (ordre.index(e["rubrique"]), e["nom"]))
    with open(os.path.join(personnages.DOSSIER, "index.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, indent=1)
    print(f"{ecrits} personnages générés, {len(index)} dans l'index")
    consigne(index, ordre)
    planche(index)


def consigne(index, ordre):
    """Met à jour la liste des personnages dans prompts/consigne-chatgpt.md."""
    chemin = "prompts/consigne-chatgpt.md"
    texte = open(chemin, encoding="utf-8").read()
    debut = "<!-- PERSONNAGES : liste mise à jour par reel/catalogue.py, ne pas modifier à la main -->"
    fin = "<!-- /PERSONNAGES -->"
    lignes = []
    for r in ordre:
        noms = ", ".join(f"`{e['id']}` ({e['nom']})" for e in index if e["rubrique"] == r)
        lignes.append(f"- {r} : {noms}")
    a, b = texte.index(debut) + len(debut), texte.index(fin)
    texte = texte[:a] + "\n" + "\n".join(lignes) + "\n" + texte[b:]
    decors = json.load(open("public/decors.json", encoding="utf-8"))
    d1, d2 = "<!-- DECORS : liste mise à jour par reel/catalogue.py, ne pas modifier à la main -->", "<!-- /DECORS -->"
    a, b = texte.index(d1) + len(d1), texte.index(d2)
    liste = "\n".join(f"- `{id_}` : {d['nom']}" for id_, d in decors.items())
    texte = texte[:a] + "\n" + liste + "\n" + texte[b:]
    open(chemin, "w", encoding="utf-8").write(texte)
    print("consigne ChatGPT : listes des personnages et des décors mises à jour")


def planche(index):
    import cairo
    from dessin import BG, BROWN, SANS, ctext
    col, larg, haut = 10, 200, 300
    lignes = (len(index) + col - 1) // col
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, col * larg, lignes * haut)
    c = cairo.Context(s)
    c.set_source_rgb(*BG); c.paint()
    for k, e in enumerate(index):
        x, y = (k % col) * larg + larg / 2, (k // col) * haut
        spec = personnages.charger(e["id"])
        personnages.dessiner(c, spec, x, y + 250, 0.5, 1.0)
        ctext(c, e["nom"][:22], x, y + 288, SANS, 15, BROWN, maxw=190)
    os.makedirs("reel/out", exist_ok=True)
    s.write_to_png("reel/out/catalogue.png")
    print("planche : reel/out/catalogue.png")


if __name__ == "__main__":
    main()
