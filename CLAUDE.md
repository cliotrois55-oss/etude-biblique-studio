# Studio Étude Biblique — instructions pour Claude Code

Le cahier des charges complet est dans `docs/cahier-des-charges.md`. Lis-le avant toute tâche importante.

## Le projet en bref
- Appli web gratuite (PWA statique, publiée par GitHub Pages depuis `public/`) qui transforme le bloc de texte écrit par le ChatGPT de ma sœur en carrousels Instagram (PNG 1080×1350) et en Reels (MP4 1080×1920).
- L'utilisatrice n'est pas à l'aise avec l'informatique et travaille sur téléphone : chaque action tient en un ou deux appuis, avec des messages d'erreur en français simple.
- Coût total : 0 €. Pas de serveur, pas de base de données, pas d'API payante.

## Règles à ne jamais enfreindre sans demande explicite
- **Charte graphique** (section 5 du cahier des charges) : fond #F7F3EE, cadre #D6CBBF, texte #5C4033, texte secondaire #8C7B6B, DejaVu Serif et DejaVu Sans embarquées dans l'appli. Référence visuelle : `exemples/luc1_slides/`.
- **Spécifications vidéo** (section 6) : MP4 H.264 1080×1920, 30 i/s, scènes calées sur la durée de la voix + environ 1 s, fondus de 0,45 s, rien d'important dans les 350 px du bas.
- **Format du bloc** (section 4) : si tu le modifies, mets à jour en même temps l'appli, le moteur Reel, `prompts/consigne-chatgpt.md` et les exemples.
- **Citations** : Louis Segond 1910 en français, King James en anglais (libres de droits).
- **Sécurité** : aucune clé API dans le dépôt. La clé ElevenLabs vient de la variable d'environnement `ELEVENLABS_API_KEY`.
- **Personnages** : style chibi défini dans `reel/reel_luc1.py` (Zacharie, Marie, Gabriel). Tout nouveau personnage ou toute nouvelle pièce doit respecter ce style, et va dans `personnages/` pour servir à nouveau.

## Procédure « un prompt de Reel arrive »
1. Lire le bloc (`===ETUDE===` … `===FIN===`).
2. Vérifier que chaque personnage de `PERSONNAGES` existe ; sinon, le créer dans le style existant et l'ajouter à `personnages/`.
3. Voix : utiliser les MP3 fournis s'il y en a ; sinon générer chaque ligne `VOIX:` avec ElevenLabs (voix « Lise – Calm, Soft & Soothing »), une génération par scène.
4. Fixer la durée de chaque scène = durée de sa voix + environ 1 s (7 s minimum sans voix).
5. Rendre les scènes avec le moteur, les assembler, ajouter le son normalisé à −16 LUFS.
6. Enregistrer le MP4 dans `reels/AAAA-MM-JJ_<livre>.mp4`, le pousser et me donner le fichier.

## État de départ
- `reel/reel_luc1.py` : moteur Python + Cairo + ffmpeg qui a produit le Reel Luc 1 du 1er décembre 2026 (scènes codées en dur). Première tâche : le généraliser pour qu'il lise un bloc et le générateur de personnages à pièces.
- `exemples/` : les 6 slides Luc 1 de référence, les 5 voix ElevenLabs et le bloc d'exemple.
- `reels/` : le Reel Luc 1 validé, référence de style pour la vidéo.
- `public/` : à créer (appli V1, voir section 9 du cahier des charges).
