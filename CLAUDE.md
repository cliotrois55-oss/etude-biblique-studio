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
- **Sécurité** : aucune clé API dans le dépôt. La clé ElevenLabs vient de la variable d'environnement `ELEVENLABS_API_KEY` (moteur Python) ou est collée une fois dans l'appli (gardée dans le téléphone, envoyée seulement à ElevenLabs).
- **Voix** : avec un forfait ElevenLabs gratuit, l'API refuse les voix de la bibliothèque (dont « Lise ») ; on utilise une voix créée dans le compte (Voice Design) : « test coco » (`KYVnFrRpHqG0fSMW2CFh`). Moteur Python : `ELEVENLABS_VOICE_ID` ; appli : choix dans « Réglages des voix ». Modèle **`eleven_v3`**, stabilité 0,5 (la v2 était trop monotone) — réglage dans `reel/reel.py` et `public/js/reel/audio.js`.
- **Personnages** : style chibi défini dans `reel/reel_luc1.py` (Zacharie, Marie, Gabriel). Tout nouveau personnage ou toute nouvelle pièce doit respecter ce style, et va dans `personnages/` pour servir à nouveau.

## Procédure « un prompt de Reel arrive »
1. Lire le bloc (`===ETUDE===` … `===FIN===`).
2. Vérifier que chaque personnage de `PERSONNAGES` existe ; sinon, le créer dans le style existant et l'ajouter à `personnages/`.
3. Voix : utiliser les MP3 fournis s'il y en a ; sinon générer chaque ligne `VOIX:` avec ElevenLabs (voix « Lise – Calm, Soft & Soothing »), une génération par scène.
4. Fixer la durée de chaque scène = durée de sa voix + environ 1 s (7 s minimum sans voix).
5. Rendre les scènes avec le moteur, les assembler, ajouter le son normalisé à −16 LUFS.
6. Enregistrer le MP4 dans `reels/AAAA-MM-JJ_<livre>.mp4`, le pousser et me donner le fichier.

## État actuel
- `public/` : appli V1 (PWA statique). `js/bloc.js` lit le bloc, `js/slide.js` dessine les slides 1080×1350 (positions calées sur `exemples/luc1_slides/`), `js/app.js` gère l'écran (coller → aperçu → enregistrer / copier la légende). Polices DejaVu dans `public/fonts/`.
- Écran (V1 complète) : coller le bloc, aperçu, **correction sur la slide** (toucher une slide → fenêtre d'édition, le bloc corrigé est gardé dans le téléphone), **alerte de débordement** (slide en rouge + explication, `dessinerSlide` renvoie `debordements`), **@ Instagram** discret (réglage, gardé dans le téléphone), bouton **Copier la consigne ChatGPT** (le workflow copie `prompts/consigne-chatgpt.md` dans `public/`), légende à copier.
- Champ optionnel **`PARTAGE:`** (en-tête du bloc) : phrase qui invite à envoyer l'étude à quelqu'un ; affichée en pastille brune en bas de la dernière slide et sur le bouton de fin des Reels. Sans ce champ, le Reel prend une phrase par défaut choisie d'après le livre (`appelPartage` / `appel_partage`). `exemples/luc1_bloc.txt` n'a volontairement pas ce champ (référence du test) ; `exemples/luc2_bloc.txt` l'a.
- **Plus de publications** (`public/js/formats.js`) : Story couverture, Story sondage (question = dernière phrase interrogative de la dernière slide, emplacement pour le sticker), fond d'écran du verset, toutes en 1080×1920 ; **Reel verset** (10 à 15 s, `SceneVerset` dans `scenes.js`, verset = titre de la dernière slide lu par la voix, mots qui apparaissent au fil de la voix) — uniquement dans l'appli, pas dans le moteur Python.
- **Personnages qui parlent** (les deux moteurs) : la bouche suit le volume de la voix (`enveloppe`, 30 i/s). Parle : celui qui dit la citation « … » (moment estimé d'après sa place dans le texte), sinon le personnage principal (premier qui ne flotte pas) pendant toute la voix.
- `tests/comparer.html` : test de non-régression visuelle. Lancer `python3 -m http.server 8765` à la racine puis ouvrir `http://localhost:8765/tests/comparer.html` : doit afficher « ✅ RÉUSSI » (chaque ligne à ±2 px de la référence). À relancer après toute modification de `slide.js`.
- `.github/workflows/pages.yml` : publie `public/` sur GitHub Pages à chaque push sur `main` (Settings → Pages → Source : GitHub Actions).
- `reel/reel.py` : moteur Reel généralisé (lit un bloc). `reel/bloc.py` = même lecture que `bloc.js`, `reel/dessin.py` = outils Cairo, `reel/personnages.py` = générateur de personnages à pièces. Exemple : `python3 reel/reel.py exemples/luc1_bloc.txt` (voix `exemples/luc1_voix_N.mp3` trouvées automatiquement) ; `--apercu 2@4` pour des PNG ; `--elevenlabs` pour générer les voix.
- Générateur de personnages (version `GENERATEUR` = 2, même valeur en JS et en Python) : tête nue → pièce « cheveux courts » ; la « frange » ne sert que sous un voile ou une capuche ; « chauve » possible. Un personnage gardé dans le téléphone avec une version plus ancienne est redessiné. Changer le générateur = augmenter `GENERATEUR` des deux côtés.
- **Catalogue** : `personnages/catalogue.txt` (une ligne PERSO par personnage, rangées par rubriques « ## … ») → `python3 reel/catalogue.py` fabrique `personnages/<id>.json`, `personnages/index.json` (galerie de l'appli : ⚙️ Réglages → « Voir les personnages »), met à jour la liste dans `prompts/consigne-chatgpt.md` (entre les marqueurs `<!-- PERSONNAGES -->`) et une planche `reel/out/catalogue.png` à regarder avant de publier. Pièces disponibles : cheveux courts/frange/longs/bouclés, barbe, turban, voile, capuche, foulard, couronne, casque, auréole, ailes, bâton, rouleau, harpe, lampe, coffret, taille enfant / géant. Pour ajouter un personnage : une ligne dans le catalogue puis le script.
- `personnages/*.json` : Zacharie, Marie, Gabriel (identiques à `reel_luc1.py`) ; tout personnage inconnu du bloc y est créé automatiquement depuis sa ligne `PERSO`.
- **Reel dans l'appli** : `public/js/reel/` est la transcription JavaScript du moteur Python (`cairo.js` imite l'API Cairo sur le canvas, puis `dessin.js`, `personnages.js`, `scenes.js` = mêmes fichiers que `reel/*.py`). `audio.js` génère les voix ElevenLabs depuis le téléphone, mixe et normalise à −16 LUFS (BS.1770) ; `video.js` fabrique le MP4 selon ce que sait le navigateur : **méthode 1** tout en WebCodecs + `vendor/mp4-muxer.mjs` (Chrome, Android) ; **méthode 2** (Safari iPhone, pas d'encodeur de son) images en WebCodecs + voix enregistrée seule en AAC par MediaRecorder, trames extraites par `mp4lire.js` puis assemblées → vidéo fluide ; **méthode 3** (dernier recours) dessin et enregistrement en temps réel, saccadé sur téléphone. Sur iPhone, le son n'est autorisé que s'il est créé pendant l'appui : l'AudioContext est créé dans le clic de « Créer le Reel ». Tests Safari : `tests/safari*.html` (journal envoyé à un récepteur local, port 8767). **Toute modification du moteur Python doit être reportée dans le moteur JavaScript, et inversement.** Test : `tests/reel.html` (après `python3 reel/reel.py exemples/luc1_bloc.txt --apercu 1@6 2@2 2@9 3@8 4@6 5@4 5@9`) doit afficher « ✅ RÉUSSI ».
- Les personnages créés dans l'appli restent dans le téléphone (localStorage) ; pour les partager, les ajouter à `personnages/` (publiés avec l'appli par le workflow).
- `reel/reel_luc1.py` : moteur d'origine (scènes codées en dur), gardé comme référence.
- `exemples/` : les 6 slides Luc 1 de référence, les 5 voix ElevenLabs et le bloc d'exemple.
- `reels/` : le Reel Luc 1 validé, référence de style pour la vidéo.
