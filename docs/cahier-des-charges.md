# Cahier des charges — Studio Étude Biblique

Dec 1, 2026 · @Patrick

## 1. Contexte et objectifs

Le Studio Étude Biblique est une petite appli web gratuite qui transforme le texte écrit par ChatGPT en carrousels Instagram et en Reels, toujours dans le même style. Elle est faite pour le compte Instagram d'étude biblique de ma sœur.

Aujourd'hui, elle génère ses images dans ChatGPT : elle atteint souvent la limite gratuite et devra bientôt payer. Le design varie aussi d'une génération à l'autre.

Objectifs :

- **Arrêter la génération d'images dans ChatGPT.** ChatGPT ne fait plus que le texte, l'appli fait les images.
- **Garder son ChatGPT** pour la rédaction, car il écrit déjà à sa manière.
- **Avoir un design identique à chaque post** : mêmes polices, même mise en page, mêmes couleurs.
- **Produire aussi des Reels** avec des personnages bibliques mignons et une voix off.
- **Ne rien payer** : hébergement, outils et services gratuits.

## 2. Utilisatrice, contraintes et principes

L'utilisatrice n'est pas à l'aise avec l'informatique et travaille sur son téléphone : chaque action doit tenir en un ou deux appuis.

| Contrainte | Exigence |
| --- | --- |
| Coût | 0 € : hébergement, outils et services gratuits uniquement |
| Appareil | Mobile d'abord (iPhone ou Android à confirmer), utilisable aussi sur ordinateur |
| Simplicité | Pas de compte, pas de réglage technique ; coller, voir, télécharger |
| Rédaction | Les textes restent écrits par son ChatGPT |
| Design | Identique à chaque post, sans qu'elle ait à le régler |
| Données | Rien ne quitte son téléphone, sauf les phrases envoyées à ElevenLabs pour la voix |
| Maintenance | Le code vit dans un dépôt Git que Claude Code peut relire à chaque session |

Principes de conception :

- **ChatGPT écrit, l'appli met en page.** Aucune génération d'image par IA.
- **Un format de bloc unique**, toujours le même, que l'appli reconnaît tout seul.
- **Tout se calcule dans le navigateur** : pas de serveur, pas de base de données.
- **Ce qui est nouveau passe par Claude une seule fois** (un personnage, une pièce), puis sert pour toujours.

## 3. Workflow global

&#91;embedded content: circuit ChatGPT → appli → carrousel et Reel\]

ChatGPT ne fait plus que le texte. L'appli produit le carrousel tout de suite ; le Reel passe par moi et Claude Code en V1, puis se fait dans l'appli en V2. ElevenLabs fournit la voix dans les deux cas.

## 4. Format du bloc ChatGPT et consigne du Projet

ChatGPT termine chaque réponse par un bloc au format fixe ; l'appli le lit sans intervention et ignore tout le texte au-dessus.

**Structure narrative d'une étude (nombre de slides libre, de 1 à 20 ; ci-dessous la progression type) :**

1. Couverture : « ÉTUDE BIBLIQUE · \[Livre Chap\] », titre en deux phrases courtes qui se répondent, une phrase de résumé.
2. Premier personnage ou élément du passage.
3. Deuxième personnage ou élément.
4. Le contraste ou point clé, avec citations du texte.
5. Ce que ce passage nous enseigne.
6. À méditer : un verset fort et une application, terminée par une question au lecteur.

Pour un passage sans deux personnages (parabole, psaume…), ChatGPT adapte les slides 2 à 4 en gardant la progression.

**Format du bloc :**

```text
===ETUDE===
LIVRE: Luc 1
SERIE: Avent
LEGENDE: texte de la légende Instagram
HASHTAGS: #etudebiblique #luc #avent
---SLIDE---
ETIQUETTE: ZACHARIE
TITRE: Un homme de foi… mais déstabilisé
FR: texte français, 2-3 phrases
EN: traduction anglaise
REF: Luc 1:18-20
VOIX: phrase de voix off pour le Reel
PERSOS: zacharie(doute), gabriel
---SLIDE---
…
---PERSONNAGES---
PERSO: zacharie | Zacharie | homme | âgé | barbe blanche | turban blanc | robe beige
PERSO: marie | Marie | femme | jeune | cheveux bruns | voile bleu | robe crème
===FIN===
```

**Règles d'écriture données à ChatGPT :** titres de 8 mots maximum, textes de 2 à 3 phrases, toujours le français puis la traduction anglaise, références précises. Les citations bibliques en français viennent de la Louis Segond 1910 et celles en anglais de la King James, deux traductions libres de droits. La ligne VOIX tient en une à deux phrases lues calmement.

**Consigne à coller dans le Projet ChatGPT « Étude biblique » :** elle reprend la structure narrative, les règles d'écriture et le format du bloc ci-dessus. L'appli la fournit avec un bouton « Copier la consigne ChatGPT », pour la remettre à jour facilement si le format évolue.

**Mise en place du Projet ChatGPT (gratuit) :** déplacer les anciennes conversations d'étude dans le Projet, ajouter 2 ou 3 anciens carrousels réussis comme fichiers d'exemple (5 fichiers maximum en gratuit), et ouvrir une nouvelle conversation par étude.

## 5. Module carrousel

L'appli reproduit exactement le style de ses posts actuels, en PNG 1080 × 1350 (format 4:5 d'Instagram).

**Charte graphique (relevée sur ses posts de Luc 1) :**

| Élément | Valeur |
| --- | --- |
| Fond | Crème #F7F3EE |
| Cadre | Bordure fine #D6CBBF, coins arrondis, marge de 55 px |
| Texte principal | Brun #5C4033 |
| Texte secondaire | Brun grisé #8C7B6B |
| Titres | DejaVu Serif Bold, environ 56 px, centrés sur 2 lignes |
| Texte français | DejaVu Serif, environ 30 px |
| Texte anglais | DejaVu Serif Italic, environ 30 px |
| Étiquettes | DejaVu Sans, majuscules espacées, environ 22 px |
| En-tête | Croix ✝ centrée en haut |
| Pied | Référence biblique, puis numéro « 01 / 06 » |

Les polices sont embarquées dans l'appli, pas chargées depuis Internet, pour un rendu identique partout et un fonctionnement hors ligne.

**Fonctionnement :**

1. Elle colle le bloc (bouton « Coller » qui lit le presse-papiers).
2. Les slides s'affichent aussitôt en aperçu, faciles à faire défiler.
3. Elle peut corriger un mot directement sur une slide.
4. Elle exporte : partage direct vers Instagram (toutes les images d'un coup), ou téléchargement des PNG.

**Garde-fous :**

- **Alerte de débordement** : une slide passe en rouge si un texte dépasse sa zone, au lieu de réduire la taille du texte.
- **Bloc incomplet** : si ChatGPT a oublié un champ, l'appli le signale en clair (« Slide 3 : il manque la traduction anglaise »).
- **Nombre de slides libre**, de 1 (verset du jour) à 20 (maximum Instagram) : couverture en premier, « À méditer » en dernier, autant de slides que le passage le demande entre les deux.

**Légende :** la légende et les hashtags du bloc s'affichent avec un bouton « Copier », prêts à coller dans Instagram.

## 6. Module Reel

Le Reel résume l'étude en 35 à 50 s, avec des personnages bibliques mignons animés par du code, dans la charte du carrousel. Il est produit par Claude Code via un prompt (V1), puis directement dans l'appli (V2).

**Spécifications vidéo (validées sur le Reel Luc 1 du 1er décembre 2026) :**

| Élément | Valeur |
| --- | --- |
| Format | MP4 H.264, 1080 × 1920, 30 images/s |
| Durée | 35 à 50 s, rythme lent pour laisser le temps de lire |
| Scènes | Une scène par slide, environ 5 à 6 |
| Durée d'une scène | La durée de sa voix + environ 1 s de respiration (au minimum 7 s sans voix) |
| Transitions | Fondu de 0,45 s par le fond crème |
| Textes | Étiquette, titre, bulles de dialogue, sous-titres FR + EN, référence |
| Zone sûre | Rien d'important dans les 350 px du bas (interface Instagram) |
| Fin | Bouton « Enregistre pour méditer » et question au lecteur |
| Son | Voix off ElevenLabs, volume normalisé à −16 LUFS ; musique ajoutée dans Instagram |

**Personnages (générateur à pièces) :** chaque personnage est assemblé à partir de pièces dessinées une fois, dans le même style chibi (grosse tête, petit corps, joues roses).

- Corps : homme, femme, enfant ; jeune ou âgé.
- Cheveux et barbe : longueur, couleur, bouclés ou lisses.
- Coiffe : voile, turban, couronne, capuche, aucune.
- Vêtements : robe ou tunique, couleur choisie dans une palette accordée à la charte.
- Accessoires : bâton, harpe, rouleau, lampe, filet, épée, tables de la loi, ailes et auréole.
- Expressions : neutre, doute, joie, prière, surprise.
- Animations : respiration, clignement des yeux, apparition en rebond, flottement des anges.

Zacharie, Marie et Gabriel existent déjà ; ils servent de référence de style. Quand une pièce manque (un chameau, l'arche…), on la fait dessiner une fois par Claude Code, puis elle reste dans la bibliothèque.

**Voix off (ElevenLabs) :**

- Voix retenue : Lise – Calm, Soft & Soothing.
- Une génération par scène, à partir des lignes VOIX du bloc.
- Version gratuite : 10 000 crédits par mois, soit environ 20 Reels. Usage non commercial et mention « Voix : elevenlabs.io » obligatoire dans la légende.
- Clé API limitée à la synthèse vocale, avec un plafond de crédits ; jamais écrite dans le dépôt.

**V1 – Reel par prompt :**

1. Ma sœur appuie sur « Préparer le Reel » : l'appli fabrique un message contenant le bloc et une ligne d'instructions.
2. Elle me l'envoie par WhatsApp avec le bouton Partager.
3. Je le colle dans Claude Code, ouvert sur le dépôt.
4. Claude Code génère les voix (ou utilise les MP3 fournis), cale les scènes, rend la vidéo et l'enregistre dans reels/.
5. Je lui renvoie le MP4.

**V2 – Reel dans l'appli :** le bouton « Créer le Reel » fait tout sur son téléphone. L'appli appelle ElevenLabs avec sa clé, enregistrée une fois en local, ajuste les scènes, anime les personnages, enregistre la vidéo et propose le partage vers Instagram. Elle ne passe pas par Claude : l'abonnement Claude Pro ne peut pas être appelé par une appli, et l'API d'Anthropic est payante.

## 7. Architecture technique et hébergement GitHub Pages

Tout est sur GitHub : le code vit dans un dépôt public et l'appli est publiée gratuitement sur GitHub Pages. Tout le travail (lecture du bloc, dessin, export) se fait dans le navigateur du téléphone, sans serveur.

| Brique | Choix | Coût |
| --- | --- | --- |
| Appli | HTML, CSS et JavaScript sans framework, rendu des slides en Canvas | 0 € |
| Installation | PWA : icône sur l'écran d'accueil, plein écran, hors ligne | 0 € |
| Dépôt | GitHub, dépôt public (aucune donnée sensible dedans) | 0 € |
| Hébergement | GitHub Pages, en HTTPS, mis à jour à chaque push | 0 € |
| Stockage | Sur le téléphone uniquement (historique, clé ElevenLabs) | 0 € |
| Moteur Reel V1 | Python + Cairo + ffmpeg, lancé par Claude Code sur le web | Inclus dans Claude Pro |
| Moteur Reel V2 | Canvas + enregistrement vidéo du navigateur | 0 € |
| Voix | API ElevenLabs, plan gratuit | 0 € (10 000 crédits/mois) |
| Relais éventuel | Cloudflare Workers, seulement si l'API ElevenLabs refuse les appels du navigateur | 0 € |

**Mise en ligne sur GitHub Pages :**

1. Créer le dépôt public `etude-biblique-studio` sur GitHub.
2. Mettre l'appli dans le dossier `public/`.
3. Ajouter le workflow `.github/workflows/pages.yml` (GitHub Actions) qui publie `public/`, puis choisir « GitHub Actions » comme source dans Settings → Pages.
4. À chaque push sur `main`, le site est republié en une ou deux minutes.
5. Le lien prend la forme `https://<pseudo>.github.io/etude-biblique-studio/`.
6. Envoyer le lien à ma sœur ; elle l'ouvre et choisit « Ajouter à l'écran d'accueil ».

Le dépôt est public car GitHub Pages gratuit l'exige. Il ne contient ni texte privé ni clé : les études et la clé ElevenLabs restent sur le téléphone de ma sœur, et la clé utilisée par Claude Code reste dans les réglages de son environnement cloud.

## 8. Dépôt, CLAUDE.md et travail avec Claude Code

Le dépôt sert de mémoire au projet : Claude Code le relit à chaque session, donc le moteur, les personnages et les règles restent identiques d'une fois sur l'autre.

**Arborescence :**

```text
etude-biblique-studio/
├── CLAUDE.md              instructions lues par Claude Code à chaque session
├── README.md              guide d'utilisation pour ma sœur
├── .github/workflows/
│   └── pages.yml          publication automatique sur GitHub Pages
├── public/                l'appli (ce qui est en ligne)
│   ├── index.html
│   ├── manifest.json      installation sur l'écran d'accueil (PWA)
│   ├── sw.js              fonctionnement hors ligne
│   ├── fonts/             DejaVu Serif et Sans
│   └── js/                lecture du bloc, rendu des slides, export
├── personnages/           pièces et personnages, partagés par l'appli et le moteur
├── reel/                  moteur vidéo (version Python du 1er décembre 2026)
├── prompts/               consigne du Projet ChatGPT, prompt « Préparer le Reel »
├── exemples/              blocs d'exemple (Luc 1) pour les tests
├── docs/                  ce cahier des charges
└── reels/                 vidéos produites
```

**Contenu du CLAUDE.md :**

- Le but du projet et l'utilisatrice, en trois lignes.
- La charte graphique (section 5) et les spécifications vidéo (section 6), à ne jamais modifier sans demande explicite.
- Le format du bloc (section 4) et l'obligation de garder l'appli, le moteur et la consigne ChatGPT alignés quand il évolue.
- La procédure « un prompt de Reel arrive » : lire le bloc, créer les pièces manquantes, générer ou caler les voix, rendre, enregistrer dans reels/, renvoyer le MP4.
- La règle des citations : Louis Segond 1910 en français, King James en anglais.
- La sécurité : aucune clé API dans le dépôt ; la clé ElevenLabs passe par une variable d'environnement.

**Claude Code sur le web :** je travaille depuis claude.ai/code ou l'onglet Code de l'appli Claude, sur mon téléphone, sans ordinateur. La session cloud clone le dépôt GitHub, fait le travail et pousse les changements sur une branche ([source](https://code.claude.com/docs/en/claude-code-on-the-web)).

Mise en place, une seule fois :

1. Connecter GitHub à claude.ai/code et installer l'application Claude GitHub sur le dépôt `etude-biblique-studio`.
2. Dans l'environnement cloud, autoriser l'accès réseau à `api.elevenlabs.io` et y ajouter la clé ElevenLabs comme secret (jamais dans le dépôt).
3. Ajouter un script d'installation qui installe `pycairo` et vérifie la présence de `ffmpeg` pour le moteur vidéo.
4. Fusionner les branches de Claude Code dans `main` pour mettre l'appli en ligne ; les Reels produits sont aussi enregistrés dans `reels/`.

## 9. Fonctions par version

La V1 remplace dès maintenant la génération d'images dans ChatGPT ; les versions suivantes ajoutent le Reel dans l'appli et des formats pour faire grandir le compte.

| Version | Fonctions | Condition pour passer à la suivante |
| --- | --- | --- |
| V1 – Carrousel | Coller le bloc, aperçu des slides, correction sur la slide, export PNG et partage vers Instagram, légende à copier, alerte de débordement, son @ discret sur chaque slide, consigne ChatGPT à copier, installation sur l'écran d'accueil. Reel par prompt via Claude Code | Ma sœur publie 3 carrousels de suite sans aide |
| V2 – Reel dans l'appli | Bouton « Créer le Reel » : générateur de personnages à pièces, voix ElevenLabs avec sa clé, scènes calées sur la voix, export MP4 et partage. Version Story 9:16 de la couverture | Le Reel s'exporte correctement sur son téléphone |
| V3 – Croissance du compte | Verset du jour (1 slide), carrousel quiz, mot hébreu ou grec, fiche personnage ou frise. Couleur par série (Avent, Pâques). Historique des études publiées, aperçu de la grille du profil, calendrier éditorial. Page « lien en bio » qui regroupe ses études, fiche PDF par étude | – |

La programmation des posts reste dans Meta Business Suite (gratuit), en dehors de l'appli.

## 10. Critères d'acceptation, risques et points à vérifier

**Critères d'acceptation de la V1 :**

- [ ] Le bloc d'exemple Luc 1 donne 6 slides identiques à ses posts actuels, à côté l'une de l'autre.
- [ ] Du bloc collé aux images dans Instagram : 4 appuis au plus.
- [ ] Un bloc avec un champ manquant affiche un message clair, sans planter.
- [ ] Un texte trop long est signalé en rouge sur sa slide.
- [ ] L'appli s'installe sur l'écran d'accueil et s'ouvre sans réseau.
- [ ] Le lien GitHub Pages s'ouvre sur son téléphone.
- [ ] Un prompt « Préparer le Reel » collé dans Claude Code donne un MP4 dans le style du Reel Luc 1.

**Risques et parades :**

| Risque | Parade |
| --- | --- |
| ChatGPT oublie ou déforme le format du bloc | Lecture tolérante (espaces, accents, majuscules) et message précis ; consigne à recopier en un appui |
| Limite gratuite de ChatGPT atteinte | Le texte consomme beaucoup moins que les images ; en cas de limite, ChatGPT passe sur un modèle plus léger |
| Crédits ElevenLabs épuisés | Plafond sur la clé ; Reel sans voix ou voix lue par elle dans Instagram |
| Clé ElevenLabs exposée | Clé limitée à la synthèse vocale, plafonnée, jamais dans le dépôt, supprimée et recréée en cas de doute |
| Style des Reels qui dérive | Moteur et personnages dans le dépôt, règles dans CLAUDE.md |
| Ma sœur dépend de moi pour les Reels (V1) | Passage à la V2 dès que l'export vidéo est validé sur son téléphone |

**Points à vérifier pendant le développement :**

- Son téléphone : iPhone ou Android.
- Son @ Instagram, pour l'afficher sur les slides.
- Le partage de plusieurs images d'un coup vers Instagram depuis le navigateur.
- L'enregistrement d'une vidéo MP4 dans le navigateur de son téléphone (V2).
- L'appel direct à l'API ElevenLabs depuis le navigateur ; sinon, un petit relais gratuit (Cloudflare Workers).
- L'accès de la session cloud à l'API ElevenLabs et l'installation de pycairo et ffmpeg.

## Sources

- [Claude Code on the web – documentation](https://code.claude.com/docs/en/claude-code-on-the-web)
- [GitHub Pages – documentation](https://docs.github.com/fr/pages)
- [ElevenLabs – facturation et licence du plan gratuit](https://elevenlabs.io/docs/product-guides/administration/billing)
- [Projets dans ChatGPT – aide OpenAI](https://help.openai.com/en/articles/10169521-projects)
