# Design system — EM2D Innovation

Ce document répond au livrable de la section 8 du cahier des charges : **analyse comparative des trois palettes, recommandation**, puis les règles visuelles (couleurs, typographie, espacements, composants) que tout le site et le back-office appliquent.

**Décision actuelle : les quatre couleurs du fondateur** (brun, orange, sable, crème, D-024) **sur la structure d'un grand site marchand** (D-023). Le texte et l'en-tête sont bruns, le fond de page crème avec des cartes blanches, les actions orange foncé ; l'orange vif signe le décor et le logo. Voir [DECISIONS.md](DECISIONS.md).

---

## 1. Analyse comparative des palettes

![Comparaison des trois palettes](assets/comparaison_palettes.png)

### 1.1 Méthode

Le cahier demande de juger trois critères : **lisibilité**, **contraste** et **cohérence avec les domaines** (tech, commerce, agriculture).

Le contraste se mesure avec le **ratio de contraste WCAG 2.1** : un nombre entre 1:1 (aucune différence, blanc sur blanc) et 21:1 (noir sur blanc). Les seuils officiels (niveau AA) :

| Usage | Ratio minimum |
|---|---|
| Texte normal | **4,5:1** |
| Grand texte (≥ 24 px, ou ≥ 18,7 px en gras) | **3:1** |
| Éléments d'interface (bordure de champ, icône utile) | **3:1** |

Les ratios ci-dessous ont été **calculés** (formule de luminance relative WCAG), pas estimés.

> **Pourquoi c'est important ici :** la section 6.8 exige des « contrastes conformes », et une partie des clients consultera le site sur mobile, en extérieur, en plein soleil. Un faible contraste y devient illisible.

### 1.2 Résultats

| Combinaison | P1 Navy/Cream/Coral | P2 Charcoal/Sand/Blue | P3 Navy/OffWhite/Green/Copper |
|---|---|---|---|
| Couleur principale sur blanc | **16,52** ✓ | **13,77** ✓ | **15,97** ✓ |
| Couleur principale sur fond secondaire | **15,19** ✓ (Cream) | 8,05 ✓ (Sand) | **14,91** ✓ (Off White) |
| Accent sur blanc (texte ou lien en accent) | 2,78 ✗ | 2,61 ✗ | 4,25 ✗ (Green) · 3,79 ✗ (Copper) |
| Texte blanc sur bouton accent | 2,78 ✗ | 2,61 ✗ | 4,25 ✗ (Green) · 3,79 ✗ (Copper) |
| Texte principal sur bouton accent | **5,95** ✓ | 5,28 ✓ | 3,76 ✗ (Green) · 4,21 ✗ (Copper) |
| Accent sur fond secondaire | 2,55 ✗ | **1,53** ✗✗ | 4,25 ✗ |

✓ = conforme AA pour du texte normal (≥ 4,5). ✗ = non conforme.

### 1.3 Lecture des résultats

**Palette 1 — Navy / Cream / Coral (préférée dans le cahier)**
- Le Navy offre le **meilleur contraste des trois** (16,5:1) : texte très lisible, image sérieuse et « premium ».
- Le Cream (#F8F5F0) adoucit les grandes surfaces sans perdre de contraste (15,2:1).
- Le Coral est **inutilisable comme couleur de texte** sur fond clair (2,8:1). En revanche, **Navy sur Coral passe (5,95:1)** : un bouton Coral doit porter un texte Navy, jamais blanc.
- Cohérence : le Navy évoque la technologie et la confiance (banque, Stripe, Microsoft) ; le Coral apporte une touche chaleureuse qui évite l'aspect froid d'un site purement « tech ». Point faible : rien n'évoque l'agriculture, à compenser par la photographie et non par une couleur de plus.
- Risque : le Coral est proche du rouge. Sur un site marchand, il ne faut pas qu'un bouton « Devis » ressemble à un message d'erreur. D'où une couleur d'erreur distincte (rouge foncé #B91C1C, toujours accompagnée d'une icône et d'un texte).

**Palette 2 — Charcoal / Sand / Electric Blue (écartée)**
- Electric Blue sur Sand donne **1,53:1** : le pire résultat de l'analyse, illisible.
- Le Sand (#D8C3A5) est trop foncé pour un fond de page et trop clair pour du texte : il n'a pas de rôle clair.
- Charcoal + bleu électrique rappelle les sites de jeux vidéo ou les marketplaces génériques, que la section 8 interdit explicitement.

**Palette 3 — Navy / Off White / Green / Copper (alternative solide)**
- C'est la seule qui évoque directement l'agriculture (Green) : cohérence de domaine supérieure.
- Mais **aucun des deux accents ne passe le seuil 4,5:1**, ni en texte, ni avec du texte blanc ou Navy dessus. Il faudrait foncer le vert (#1F7A4D → 5,3:1) et le cuivre (#9A5B26 → 5,4:1), ce qui les rend plus ternes.
- Deux accents au lieu d'un : plus de décisions à chaque écran, risque d'incohérence pour un développeur seul.

### 1.4 Première recommandation (remplacée, voir §1.5)

**Palette 1**, parce qu'elle a le meilleur contraste de base, qu'elle est la préférée du fondateur et que son seul défaut (le Coral en texte) se règle par une règle d'usage simple, sans modifier la couleur de marque.

On emprunte à la palette 3 le **vert foncé #1F7A4D comme couleur sémantique « succès »** (stock disponible, paiement reçu) : il apporte un rappel discret de l'agriculture là où il a un sens.

### 1.5 Historique : de la palette Navy à la palette du fondateur

1. **D-003** : palette 1 du cahier (Navy, Cream, Coral), non validée.
2. **D-011** : le fondateur propose une palette chaude (brun `#2B1E17`, orange `#E4572E`, sable `#E8D8C3`, crème `#FBF6EE`). Elle est mélangée au Navy, par crainte qu'une palette tout en tons de terre fasse moins « technologie ».
3. **D-014** : couleurs adaptées de LDLC (en-tête Navy, actions bleues, fond gris).
4. **D-024 (actuelle)** : après avoir vu la boutique, le fondateur trouve le contraste Navy/bleu peu à son goût et demande **ses quatre couleurs**. La structure de grand site marchand (D-023) reste ; seules les couleurs changent.

Ce que l'analyse de D-011 avait montré reste vrai, et on en tient compte :

| Combinaison | Ratio | Verdict |
|---|---|---|
| Brun sur crème | 15,01 | ✓ excellent |
| Brun sur sable | 11,56 | ✓ excellent |
| Texte blanc sur orange `#E4572E` | 3,68 | ✗ pour du texte courant |
| Orange sur crème | 3,42 | ✗ pour du texte courant |
| Brun sur orange | 4,38 | ✗ de justesse |
| Sable sur crème | 1,30 | se distinguent à peine |

**La solution n'est pas de changer l'orange du fondateur, mais de lui donner une famille.** L'orange `#E4572E` reste la couleur d'accent, là où il n'a pas à porter de texte : icônes, formes de décor, carré du logo. Pour les boutons et les liens, on prend **la même teinte assombrie**, `orange-700` `#B93B15` (texte blanc dessus : 5,68:1). C'est la méthode des grands systèmes de design (Tailwind, Material) : une couleur, plusieurs nuances, chacune avec un rôle.

### 1.6 Palette actuelle (D-024)

![Palette EM2D Innovation](assets/palette-chaude/palette.png)

---

## 2. Couleurs

### 2.1 Couleurs de marque

| Jeton (token) | Valeur | Rôle |
|---|---|---|
| `brun` | `#2B1E17` | **Texte principal**, titres, en-tête, pied de page, menu du back-office |
| `brun-800` | `#3D2C22` | Bandeau du haut, survol sur fond brun, décor de la bannière |
| `orange` | `#E4572E` | **Accent décoratif** : icônes, formes, carré du logo. Jamais en petit texte |
| `orange-700` | `#B93B15` | **Action principale** (boutons, texte blanc) et **liens** |
| `orange-800` | `#9E3212` | Survol des boutons ; accent du rayon Bureautique |
| `orange-clair` | `#F28A63` | Accent **sur fond brun** : icônes du menu, sous-titre du logo, survol des liens du pied |
| `orange-100` | `#FCE8DF` | Fond léger : rayon Réseaux, pastille d'icône, survol d'un lien de catégorie |
| `sable` | `#E8D8C3` | Surfaces secondaires : rayon Informatique, badge de la bannière |
| `sable-100` | `#F3EADB` | Pastilles (sous-catégories), rayon Bureautique, visuel par défaut |
| `creme` | `#FBF6EE` | **Fond des pages** (les cartes blanches ressortent dessus) |
| `white` | `#FFFFFF` | Cartes, champs de formulaire, texte sur brun et sur orange-700 |
| `vert-100` | `#E6F0E4` | Rayon Agriculture (accent `success`) |

### 2.2 Couleurs neutres et sémantiques

| Jeton | Valeur | Rôle | Sur blanc | Sur crème |
|---|---|---|---|---|
| `ink-muted` | `#6B5A4E` | Texte secondaire (catégorie, date, aide) | 6,57 ✓ | 6,10 ✓ |
| `trait` | `#9A8472` | Bordure des champs de formulaire (≥ 3:1 exigé pour un élément d'interface) | 3,55 ✓ | 3,30 ✓ |
| `border` | `#E6DCCD` | Séparateurs et contours de cartes (décoratifs) | — | — |
| `success` | `#1F7A4D` | En stock, payé, livré | 5,32 ✓ | 4,94 ✓ |
| `warning` | `#B45309` | Stock bas, paiement en attente | 5,02 ✓ | 4,67 ✓ |
| `danger` | `#B91C1C` | Rupture, erreur, annulation | 6,47 ✓ | 6,01 ✓ |

### 2.3 Tableau des combinaisons

Ratios calculés avec la formule WCAG (luminance relative). ✓ = texte courant (≥ 4,5) ; (≥3) = seulement grand texte, icône ou bordure utile ; ✗ = interdit.

| Texte ↓ / Fond → | Blanc | Crème | Sable | Sable-100 | Orange-100 | Brun | Orange-700 | Orange |
|---|---|---|---|---|---|---|---|---|
| **Brun** | 16,14 ✓ | 15,01 ✓ | 11,56 ✓ | 13,53 ✓ | 13,64 ✓ | — | 2,84 ✗ | 4,38 (≥3) |
| **Blanc** | — | 1,08 ✗ | 1,40 ✗ | 1,19 ✗ | 1,18 ✗ | 16,14 ✓ | 5,68 ✓ | 3,68 (≥3) |
| **Orange-700** | 5,68 ✓ | 5,28 ✓ | 4,07 (≥3) | 4,76 ✓ | 4,80 ✓ | 2,84 ✗ | — | 1,54 ✗ |
| **Orange** | 3,68 (≥3) | 3,42 (≥3) | 2,64 ✗ | 3,09 (≥3) | 3,11 (≥3) | 4,38 (≥3) | 1,54 ✗ | — |
| **Orange-clair** | 2,44 ✗ | 2,27 ✗ | 1,75 ✗ | 2,05 ✗ | 2,07 ✗ | 6,60 ✓ | 2,32 ✗ | 1,51 ✗ |
| **Sable** | 1,40 ✗ | 1,30 ✗ | — | 1,17 ✗ | 1,18 ✗ | 11,56 ✓ | 4,07 (≥3) | 2,64 ✗ |
| **ink-muted** | 6,57 ✓ | 6,10 ✓ | 4,70 ✓ | 5,50 ✓ | 5,55 ✓ | 2,46 ✗ | 1,16 ✗ | 1,78 ✗ |
| **success** | 5,32 ✓ | 4,94 ✓ | 3,81 (≥3) | 4,46 (≥3) | 4,49 (≥3) | 3,04 (≥3) | 1,07 ✗ | 1,44 ✗ |
| **warning** | 5,02 ✓ | 4,67 ✓ | 3,60 (≥3) | 4,21 (≥3) | 4,24 (≥3) | 3,21 (≥3) | 1,13 ✗ | 1,36 ✗ |
| **danger** | 6,47 ✓ | 6,01 ✓ | 4,63 ✓ | 5,42 ✓ | 5,47 ✓ | 2,50 ✗ | 1,14 ✗ | 1,76 ✗ |

### 2.4 Règles d'usage (obligatoires)

1. **Bouton principal = `orange-700`, texte blanc**, survol `orange-800`. Une seule action principale par zone.
2. **L'orange vif `#E4572E` ne porte jamais de petit texte**, ni écrit sur fond clair (3,42:1), ni avec du blanc dessus (3,68:1). Il sert aux icônes (≥ 3:1 suffit), aux formes et au logo.
3. **Les liens sont `orange-700` et soulignés** (5,28:1 sur crème). Le soulignement les distingue des boutons et ne repose pas sur la couleur seule.
4. **Sur fond brun** : texte blanc ou crème ; accent en `orange-clair` (6,60:1) ou en sable (11,56:1). Jamais de texte `orange-700` sur brun (2,84:1). Un bouton `orange-700` à texte blanc y est permis : c'est le texte du bouton (5,68:1) qui doit être lisible.
5. **Sur fond sable, le texte est brun ou gris** (`ink-muted` 4,70:1), jamais orange-700 en petit (4,07:1).
6. **Un état n'est jamais signalé par la couleur seule** : toujours un mot (« En stock », « Rupture »). Environ 8 % des hommes ont une forme de daltonisme.
7. **Erreur = `danger` + icône + texte** : le rouge et l'orange sont voisins, le texte lève le doute.
8. **Sable et crème côte à côte se distinguent mal** (1,30:1) : séparer par du blanc ou une bordure.
9. **Champs de formulaire : bordure `trait`**, pas `border` : la limite d'un champ doit se voir (WCAG 1.4.11).

### 2.5 Répartition : la règle 60 / 30 / 10

| Part de l'écran | Couleurs | Où |
|---|---|---|
| ~60 % | Crème, blanc, sable clair | Fond de page, cartes, rayons |
| ~30 % | Brun | Texte, titres, en-tête, pied de page |
| ~10 % | Orange (orange-700 pour agir, orange vif pour décorer) | Boutons, liens, icônes |

La retenue fait l'effet « premium ». Le caractère vient aussi de **photos produits homogènes** (fond uni, même cadrage) et d'**espaces généreux**, pas de couleurs supplémentaires.

---

## 3. Typographie

| Usage | Police | Taille / graisse |
|---|---|---|
| Toute l'interface | **Inter** (gratuite, très lisible à l'écran, chiffres alignés pour les tableaux de prix) | — |
| Titre de page (h1) | Inter | 36 px (mobile 28 px) · 700 |
| Titre de section (h2) | Inter | 28 px (mobile 22 px) · 600 |
| Sous-titre (h3) | Inter | 20 px · 600 |
| Texte courant | Inter | 16 px · 400 · interligne 1,6 |
| Petit texte (légende) | Inter | 14 px · 400 |
| Prix | Inter, chiffres tabulaires (`tabular-nums`) | 18-24 px · 600 |
| Logo uniquement | **Space Grotesk** 700 (§8) | — |

Inter est chargée avec `next/font` : le fichier est servi par notre propre serveur, sans appel à Google au chargement, ce qui accélère l'affichage (exigence 6.1 sur connexion lente).

Format des prix : `65 000 FCFA` (espace comme séparateur de milliers, pas de décimales, « FCFA » après le montant).

---

## 4. Espacements, rayons, ombres

**Échelle d'espacement : multiples de 4 px** (celle de Tailwind) : 4, 8, 12, 16, 24, 32, 48, 64, 96.

| Élément | Valeur |
|---|---|
| Marge intérieure d'une carte | 24 px (mobile 16 px) |
| Espace entre sections de page | 96 px (mobile 64 px) |
| Largeur maximale du contenu | 1200 px |
| Rayon des boutons et champs | 8 px |
| Rayon des cartes | 12 px |
| Ombre (cartes au survol uniquement) | `0 4px 16px rgba(11, 31, 58, 0.08)` |

---

## 5. Composants de base

Les composants viennent de **Shadcn/UI** (cahier, section 7.1), recolorés avec les jetons ci-dessus.

| Composant | Variantes | Règle |
|---|---|---|
| Bouton | `primaire` (fond `orange-700`, texte blanc) · `secondaire` (fond blanc, texte brun, bordure `border`) · `promo` (identique au primaire, pour l'appel « Commander ») · `danger` (fond `danger`, texte blanc, icône) | Forme pilule (`rounded-full`) comme LDLC ; hauteur minimale 44 px (cible tactile mobile) |
| Champ de saisie | normal · erreur | Libellé toujours visible au-dessus du champ ; message d'erreur sous le champ en `danger` avec icône |
| Carte produit | — | Fond blanc sur fond `creme`, photo ou visuel du rayon, marque (`ink-muted`), nom et prix bruns, disponibilité, bouton rond `orange-700` (§9.4) |
| Carte catégorie | — | Carte blanche, icône sur le fond du rayon (§9.2), texte brun |
| Badge | `succès` · `alerte` · `danger` · `nouveau` (fond `orange-100`, texte `orange-700`) | Toujours un mot, jamais une pastille seule |
| Disponibilité (étape 4) | « En stock » (`success`) · « Plus que N en stock » (`warning`, N ≤ 3) · « Rupture de stock » (`danger`) | Texte en gras + pastille décorative (`aria-hidden`) ; composant `disponibilite.tsx`. En rupture, le bouton « Ajouter au panier » est remplacé par un lien vers le contact (D-022) |
| Tableau (back-office) | — | Lignes alternées `creme`, chiffres alignés à droite, en-têtes figés au défilement |
| Pastilles de filtre (back-office) | active (fond `orange-700`, texte blanc) · inactive (fond blanc, bordure) | Liens (le filtre reste dans l'URL) avec `aria-current="page"` sur l'actif ; hauteur 44 px |
| Badge de devis (étape 5) | Brouillon (`sable`) · Envoyé (`orange-100`) · Accepté (`success`) · Refusé (`danger`) · Expiré (`warning`) | Toujours le mot ; composant `badge-devis.tsx` |
| Tuile d'indicateur (étape 5) | — | Libellé, icône de l'indicateur (carré `sable-100`), valeur (24 px gras), évolution vs période précédente : flèche Lucide (hausse, baisse, stable) + signe + couleur selon que la hausse est bonne ou mauvaise (les charges en hausse sont en rouge) ; jamais la couleur seule (§10) |
| En-tête de page (D-026) | — | `EnTetePage` : icône de la rubrique dans un carré 44 px `orange-100` / `orange-700`, titre h1, description, actions à droite (en dessous sur téléphone) |
| Lien retour (D-026) | — | `LienRetour` : flèche + nom de la page parente, `orange-700`, 44 px de haut |
| État vide (D-026) | — | `EtatVide` : icône « boîte de réception » 32 px, trait 1,5, couleur `trait`, et une phrase |
| Texte d'état (D-026) | `erreur` · `succes` | `TexteEtat` : icône (cercle alerte / cercle validé) + texte en `danger` ou `success` |
| Menu du back-office (D-026) | actif · inactif | Groupes titrés ; actif = fond `brun-800`, barre `orange-clair` à gauche, icône `orange-clair`, `aria-current="page"` ; inactif = texte blanc à 80 % |
| Actions de session (D-032) | principale · « partout » | Deux boutons côte à côte. « Se déconnecter » garde son style (contour dans *Mon compte*, texte `orange-700` + icône dans le back-office). « Déconnecter tous mes appareils » / « Déconnecter partout » est **discret** (bouton fantôme, texte `ink-muted` dans le back-office), avec une infobulle qui explique quand s'en servir ; masqué sur téléphone dans l'en-tête du back-office, faute de place |
| Compteur de sécurité (D-033) | normal · alerte | Comme la tuile d'indicateur, sans évolution : libellé, icône, valeur, période. En alerte (comptes bloqués, jetons réutilisés, valeur > 0) : valeur et carré d'icône en `danger`. Dans le journal, les lignes d'alerte ont l'icône et le libellé en `danger` : jamais la couleur seule (icônes `ICONES_SECURITE`) |
| Rappel « Protéger mon compte » (D-034) | désactivée · activée | Dans la puce de l'utilisateur de l'en-tête du back-office (lien vers *Mon compte*) : sous le nom, en `danger` et en gras tant que la double authentification est désactivée ; disparaît une fois activée. Pas de bandeau : le rappel reste discret mais permanent |
| Statut de double authentification (D-034) | activée · désactivée | Icône bouclier + mot, en gras : `success` (bouclier coché) ou `danger` (bouclier barré). Même composant dans *Mon compte* et dans la colonne de la page Utilisateurs, où « Réinitialiser » (bouton contour, petit) suit le statut activé ; « — » pour un client |
| Activation en étapes (D-034) | QR · erreur · codes | Étapes numérotées en titres (`font-semibold`), aide en `ink-muted`. QR code : image de 200 px, fond blanc, bordure `border`, modules en `brun` (#2B1E17) ; clé de secours en `font-mono` sur fond `creme`, groupée par 4. Un code faux affiche l'erreur **sous le champ** sans effacer le QR |
| Codes de secours (D-034) | — | Grille de 2 colonnes, `font-mono`, cartes `creme`, montrés une seule fois. Titre en `success` (« activée » ou « nouveaux codes »), avertissement en gras « ils ne seront plus jamais affichés », bouton « J'ai noté mes codes ». Pendant leur affichage, l'ancien statut de la carte est masqué en CSS (`group-has-data-codes-secours:hidden`) |
| Page « Code de vérification » (D-034) | normal · erreur | Même carte que la connexion, sur fond `brun`. Un seul champ (`autoComplete="one-time-code"` : le téléphone peut proposer le code), qui accepte aussi un code de secours : d'où `inputMode="text"` et non un clavier numérique ; « Téléphone perdu ? » dans un `<details>` ; lien « Recommencer la connexion » |

---

## 6. Ton rédactionnel

Le cahier (section 14.2) note que le ton de la marque n'est pas défini. Proposition **[À VALIDER]** :

- **Vouvoiement** des clients.
- **Phrases courtes et concrètes** : « Livré à Dakar en 48 h » plutôt que « Une logistique performante au service de votre satisfaction ».
- **Pas d'emoji, pas de point d'exclamation** dans l'interface (cohérent avec l'interdiction des emojis décoratifs, section 8).
- **Messages d'erreur utiles** : dire ce qui s'est passé et quoi faire. « Ce numéro Orange Money n'est pas valide. Vérifiez les 9 chiffres. » plutôt que « Erreur ».

---

## 7. Mise en œuvre dans le code

Les jetons sont déclarés une seule fois dans `frontend/src/app/globals.css` (bloc `@theme` de Tailwind CSS v4). Ils deviennent des classes utilisables partout : `bg-brun`, `bg-orange-700`, `text-ink-muted`, `bg-orange-100`, `bg-sable`…

**Règle :** aucune couleur en dur (`#2B1E17`, `bg-[#...]`) dans les composants. Si une couleur manque, on l'ajoute d'abord ici, puis dans `globals.css`.

**Composants : shadcn/ui (étape 2, D-019).** Les composants sont copiés dans `frontend/src/components/ui/` par `npx shadcn@latest add <nom>` : ils appartiennent au projet et sont adaptés à la charte.

| Rôle shadcn (`globals.css`, `:root`) | Jeton EM2D |
|---|---|
| `--primary` / `--primary-foreground` | `bleu` / blanc |
| `--background` | `creme` ; `--muted` : `sable-100` |
| `--foreground` | `brun` |
| `--secondary`, `--accent` | `sable-100`, `orange-100` |
| `--muted-foreground` | `ink-muted` |
| `--destructive` | `danger` |
| `--border` / `--input` / `--ring` | `#e2e8f0` / `#cbd5e1` / `bleu` |
| `--chart-1` à `--chart-5` | orange-700, brun, sable, success, warning (tableaux de bord) |

Adaptations faites dans les composants :
- `Button` : pilule (`rounded-full`), **44 px** minimum (`min-h-11`), variante `promo` (orange-700) pour l'appel « Commander » ;
- `Input`, `NativeSelect`, `Textarea` : 44 px, fond blanc (le fond de page est gris) ;
- `Checkbox`, `RadioGroup` : 20 px ; dans les formulaires, toute la ligne (44 px) est cliquable ;
- pas de thème sombre en V1 ; police Inter.

Ajouter un composant : `npx shadcn@latest add dialog`, puis **relire le diff** (la commande peut réécrire un composant déjà adapté).

Composants maison de l'étape 1, toujours utilisés par l'ancien code : `classes.ts` (`classesBouton`, utile pour styler un `<Link>`), `champ.tsx` (`Champ`, `Message`), `formulaire.ts` (`sansReinitialiser()`). Pour un nouvel écran : `champ-shadcn.tsx` (`ChampTexte` : libellé, aide et erreur reliés) et les composants shadcn.

**Piège CSS rencontré (étape 2).** Un `<fieldset>` refuse par défaut de rétrécir sous la largeur de son contenu (`min-inline-size: min-content`) : sur un téléphone de 360 px, le formulaire débordait. Correction : `min-w-0`. Et ne pas faire flotter la `<legend>` (`float-left`) : le contenu suivant se retrouve écrasé à côté.

---

## 8. Logo (D-020)

![En-tête de la boutique avec le logo](assets/marque/entete-boutique.png)

### 8.1 Construction

Le logo est du **texte mis en forme** : « EM » + carré orange « 2 » + « D », puis le sous-titre. Toutes les mesures sont relatives à la taille du mot (1 em) :

| Élément | Règle |
|---|---|
| Mot « EM²D » | Space Grotesk 700, approche (espacement des lettres) −0,03 em |
| Carré « 2 » | côté 0,42 em, coins arrondis à 22 % du côté, calé en haut, orange `#e4572e` (D-024), chiffre blanc à 72 % du côté |
| Sous-titre | Inter 600, majuscules, 0,22 em (jamais moins de 10 px), espacement 0,42 em, à 0,14 em sous le mot |

### 8.2 Variantes

| Variante | Fond | Mot | Sous-titre | Où |
|---|---|---|---|---|
| `clair` | blanc, crème | brun `#2b1e17` | `orange-700` `#b93b15` | connexion au back-office, documents |
| `sombre` | brun | blanc | `orange-clair` `#f28a63` | en-tête et pied de la boutique, menu du back-office |

Le sous-titre change selon l'espace : « Innovation » (boutique), « Back-office » (administration).

### 8.3 Tailles et marges

- **Taille minimale** du mot : 24 px à l'écran. En dessous, on utilise l'icône « E² ».
- **Zone de protection** : autour du logo, laisser vide au moins la hauteur du carré « 2 » (0,42 em). Pas de texte ni de bord plus proche.
- Tailles actuelles : en-tête boutique 28 px (mobile) / 34 px (D-036), menu du back-office 28 px, pied de page 24 px, connexion 30 px.

### 8.4 Icône « E² »

Tuile brune `#2b1e17` (coins à 22 %), « E » blanc, carré orange `#e4572e` « 2 » en haut à droite. Lettres dessinées en formes SVG (pas de police) : rendu identique partout. Fichiers dans `src/app/` : `icon.svg`, `favicon.ico` (16, 32, 48 px) et `apple-icon.png` (180 px, fond plein, car iOS arrondit lui-même les coins).

### 8.5 À ne pas faire

- Changer les couleurs du carré ou du mot en dehors des deux variantes.
- Déformer (étirer), ajouter une ombre ou un contour.
- Poser la variante `clair` sur fond brun, ou `sombre` sur fond clair.
- Écrire « EM2D » en Space Grotesk ailleurs que dans le logo : dans le texte courant, la marque s'écrit « EM2D Innovation » en Inter.

### 8.6 Dans le code

```tsx
import { Logo } from "@/components/logo";

<Logo variante="sombre" className="text-[2rem]" />          // en-tête
<Logo variante="sombre" sousTitre="Back-office" />          // taille héritée du parent
<Logo sousTitre={null} />                                   // mot seul
```

Le composant porte `role="img"` et `aria-label="EM2D Innovation"` : un lecteur d'écran annonce le nom, et un lien qui l'entoure prend ce nom (« EM2D Innovation, lien »).

---

## 9. Boutique : structure, rayons et visuels (D-023)

![Accueil de la boutique après la passe de design](assets/palette-chaude/accueil-bureau.png)

### 9.1 Structure des pages

| Zone | Contenu |
|---|---|
| Bandeau haut (`brun-800`, 12 px) | livraison, paiement, conseil ; seul le premier reste sur mobile |
| En-tête (`brun`) | logo, recherche (loupe sans mot), icônes Contact, Compte, Panier avec leur nom dessous (D-036, §16) |
| Barre de navigation | « Tous nos produits » (grand menu des rayons) + Votre portable, Nouveautés, Services, Promos, Aide sur toute la largeur ; tiroir ☰ sur téléphone et tablette (D-036, §16) |
| Accueil | bannière (2/3) + deux tuiles (1/3) → barre de réassurance → rayons → nouveautés → bandeau entreprises |
| Catalogue | colonne de catégories (ordinateur) ou pastilles qui défilent (mobile) ; grille 1 / 2 / 3 colonnes |
| Fiche produit | fil d'Ariane Accueil › Rayon › Catégorie ; visuel carré ; bloc prix + disponibilité + panier ; engagements |
| Pied de page | marque, rayons, aide, paiement et livraison (pastilles Espèces, Wave, Orange Money, Virement), barre © |

### 9.2 Identité des rayons (`src/lib/rayons.ts`)

| Rayon | Icône | Fond | Accent | Contraste accent/fond |
|---|---|---|---|---|
| Informatique | `Monitor` | `sable` | `brun` | 11,56:1 |
| Réseaux | `Network` | `orange-100` | `orange-700` | 4,80:1 |
| Bureautique | `Printer` | `sable-100` | `orange-800` | 6,03:1 |
| Agriculture | `Sprout` | `vert-100` `#e6f0e4` | `success` | 4,54:1 |

Chaque sous-catégorie a sa propre icône (Laptop, HardDrive, Router, Wifi, Droplets…) et hérite des couleurs de son rayon. Une catégorie inconnue reçoit `Package` sur fond `sable-100`.

### 9.3 Visuel produit (`VisuelProduit`)

- Avec photo : `object-contain` sur fond blanc, léger zoom au survol de la carte.
- Sans photo : fond pastel du rayon, deux cercles blancs en filigrane, icône Lucide trait 1,25. Tailles : `carte` (80 px), `fiche` (160 px), `vignette` (32 px). Décoratif : `aria-hidden`, le nom du produit est toujours écrit à côté.

### 9.4 Carte produit

Carte blanche, bord `border`, coins 16 px, s'élève au survol. **Deux cartes par ligne dès 360 px** (D-028) : visuel 4:3 ; marque (majuscules, 11 px puis 12 px) ; nom sur deux lignes maximum, 14 px puis 16 px (hauteur réservée pour aligner les prix) ; disponibilité en version `compact` ; prix scindé, montant gras 16 px puis 20 px + « FCFA » 12 px gris (`formatMontant`) ; bouton rond « ajouter » 44 px (cible tactile suffisante). Toute la carte est cliquable (lien étiré), le bouton reste au-dessus (`z-10`).

![Catalogue sur un téléphone de 360 px](assets/palette-chaude/rayon-mobile-360.png)

---

## 10. Graphiques et indicateurs (D-025)

Les graphiques du back-office suivent une méthode fixe : **la forme d'abord, la couleur en dernier, et la couleur se vérifie par calcul**.

### 10.1 Couleurs des séries

| Jeton | Valeur | Rôle |
|---|---|---|
| `serie-1` | `#E4572E` (l'orange de la marque) | Première série (chiffre d'affaires), barres d'une seule série |
| `serie-2` | `#8A4B1C` (caramel) | Deuxième série (marge brute) |

Validées avec le script du skill dataviz : clarté OKLCH entre 0,43 et 0,78, chroma ≥ 0,10, écart entre les deux pour un daltonien protanope ΔE = 11 (cible ≥ 8), écart en vision normale 18, contraste ≥ 3:1 sur blanc. Le **brun du texte échoue** (trop sombre et trop gris : il se confond avec les axes) : il ne sert jamais de série. Le vert `success` et le rouge `danger` restent réservés aux états.

### 10.2 Règles

- **Une seule échelle** par graphique (deux montants en FCFA sur le même axe), jamais deux axes verticaux.
- Colonnes de **24 px au plus**, bout arrondi de 4 px, pied carré sur la ligne de base ; **2 px** d'écart (couleur du fond) entre deux colonnes voisines.
- Quadrillage fin (1 px), couleur `border`, en retrait ; graduations « rondes » (0, 200 k, 400 k).
- **Légende** dès deux séries ; textes en encre de texte, jamais dans la couleur de la série.
- **Survol et clavier** : chaque mois est une zone de la largeur du mois (bien plus grande que la barre), focusable ; l'infobulle donne le mois et toutes les valeurs, la valeur en gras d'abord.
- **Tableau des données** sous chaque graphique (« Voir les données en tableau ») : rien n'est réservé à la souris ni à la vue.
- Le `viewBox` suit la largeur réelle du graphique (`ResizeObserver`) : le texte reste à 12 px sur téléphone au lieu d'être réduit avec le dessin ; sous 34 px par mois, une initiale (J F M…).
- **Un seul chiffre de tête** par écran (le résultat, 48 px sur ordinateur, 36 px sur téléphone).
- Barres horizontales d'une seule série (rayons, créances) : une seule couleur, montant au bout, tranches de créance anciennes signalées par une icône d'alerte et « à relancer ».

![Graphique des 12 derniers mois, survol de décembre](assets/etape-5/graphique-survol.png)

![Tableau de bord Finances](assets/etape-5/finances.png)

---

## 11. Icônes (D-026)

Toutes les icônes viennent de **Lucide**, la bibliothèque d'icônes de shadcn/ui, et passent par le dictionnaire **`src/lib/icones.ts`**.

### 11.1 Règles

| Règle | Détail |
|---|---|
| Une notion = une icône | On écrit `ICONES.supprimer`, jamais `Trash2` dans un écran |
| Tailles | 16 px (`size-4`) dans le texte et les boutons · 20 px (`size-5`) menu et tuiles · 14 px (`size-3.5`) badges |
| Trait | Celui de Lucide (2 px) ; 1,25 à 1,5 seulement pour les grandes icônes décoratives |
| Couleur | Héritée du texte (`currentColor`) ; `orange-700` dans les carrés `orange-100`, `orange-clair` sur le brun |
| Dans un bouton shadcn | `<ICONES.x data-icon="inline-start" aria-hidden />` : le bouton règle taille et espacement |
| Accessibilité | `aria-hidden` quand un mot accompagne l'icône ; un bouton réduit à une icône a un `aria-label` |
| États | Toujours icône **et** mot, jamais la couleur seule |
| Interdit | Les caractères qui imitent une icône (`←`, `⚠`, `✓`, `▲`, `+`, `›`) |

### 11.2 Actions et documents

| Clé | Lucide | | Clé | Lucide |
|---|---|---|---|---|
| `retour` | ArrowLeft | | `pdf` | FileText |
| `ajouter` | Plus | | `excel` | FileSpreadsheet |
| `modifier` | Pencil | | `piece` | Paperclip |
| `supprimer` | Trash2 | | `photo` | ImagePlus |
| `retirer` | X | | `facture` | ReceiptText |
| `rechercher` | Search | | `archiver` | Archive |
| `envoyer` | Send | | `externe` | ExternalLink |
| `convertir` | ArrowRightLeft | | `deconnexion` | LogOut |
| `annuler` | RotateCcw | | `telecharger` | Download |

États : `succes` CircleCheck · `erreur` CircleAlert · `refuse` CircleX · `attente` Clock · `expire` Hourglass · `vide` Inbox · `hausse` ArrowUpRight · `baisse` ArrowDownRight · `stable` Minus.

Navigation de la boutique (D-036) : `menu` Menu · `fermer` X · `deplier` ChevronDown · `catalogue` LayoutGrid · `portable` Laptop · `nouveautes` Sparkles · `services` Wrench · `promos` BadgePercent · `aide` CircleHelp.

Indicateurs : `chiffreAffaires` TrendingUp · `marge` Percent · `commandes` ShoppingBag · `panier` ShoppingBasket · `encaissements` Wallet · `charges` HandCoins · `revenus` PiggyBank · `achats` PackagePlus.

### 11.3 Rubriques du back-office (`ICONES_RUBRIQUES`)

| Rubrique | Lucide | Rubrique | Lucide |
|---|---|---|---|
| Tableau de bord | LayoutDashboard | Fournisseurs | Building2 |
| Commandes | ShoppingBag | Livraison | Truck |
| Devis | FilePen | Messages | Mail |
| Factures | ReceiptText | Tableau financier | ChartColumn |
| Clients | Users | Dépenses | HandCoins |
| Produits | Package | Revenus divers | Banknote |
| Stock | Warehouse | Utilisateurs | UserCog |
| Achats | ClipboardList | | |

Achats a d'abord eu `PackageCheck`, trop proche de `Package` (Produits) dans le menu : deux rubriques voisines ne doivent pas se ressembler.

### 11.4 Statuts

| Commande | Icône | Devis | Icône | Bon d'achat | Icône |
|---|---|---|---|---|---|
| En attente | Clock | Brouillon | FilePen | Brouillon | FilePen |
| Confirmée | BadgeCheck | Envoyé | Send | Envoyé | Send |
| Préparée | PackageOpen | Accepté | CircleCheck | Partiellement reçu | PackageOpen |
| Expédiée | Truck | Refusé | CircleX | Reçu | PackageCheck |
| Livrée | PackageCheck | Expiré | Hourglass | Annulé | CircleX |
| Annulée | CircleX | | | | |

![Tableau de bord du back-office avec le menu groupé](assets/icones/tableau-de-bord.png)

![Détail d'un devis : lien retour, badge et bouton PDF](assets/icones/devis-detail.png)

![Tuiles d'indicateurs avec leurs icônes](assets/icones/finances.png)

![Menu horizontal sur téléphone, rubrique active à l'écran](assets/icones/mobile-devis.png)

---

## 12. Parcours d'achat (D-028)

Règle de départ : **le téléphone d'abord**. Chaque écran est vérifié à 360 px, 390 px et 1280 px, sans débordement horizontal.

| Écran | Règle | Composant |
|---|---|---|
| En-tête mobile | ☰ + logo + compte + panier sur une ligne, recherche pleine largeur dessous ; rayons, liens rapides et « Contact » dans le tiroir ☰ (D-036) | `(boutique)/layout.tsx`, `tiroir-produits.tsx` |
| Liste de produits | 2 colonnes dès 360 px, `gap-3` puis `gap-4` ; squelettes de même grille | `carte-produit.tsx` |
| Tri et stock | Pastille « En stock » (vert `success` sur `vert-100` quand cochée) + liste « Trier par » ; une seule ligne sur téléphone (libellé « Trier par » lu mais masqué) ; filtre gardé dans l'URL | `barre-tri.tsx` |
| Fiche produit | Photo 4:3 sur téléphone, carrée sur ordinateur ; encadré d'achat `#zone-achat` | `produits/[slug]/page.tsx` |
| Barre d'achat | Fixée en bas, téléphone seulement, fond blanc translucide, ombre vers le haut ; visible quand l'encadré d'achat n'est pas à moitié à l'écran ; jamais deux boutons « Ajouter » visibles ; `inert` quand cachée ; marge basse du `body` pour le pied de page | `barre-achat-mobile.tsx` |
| Similaires | « Dans le rayon … », 4 produits en stock, même grille que la liste | `ProduitsSimilaires` |
| Quantité | Pilule « − n + », boutons 44 px, bord `trait` ; corbeille rouge à 1 ; « + » grisé au maximum ; opacité 60 % pendant l'envoi | `quantite-panier.tsx` |
| Étapes | Pastilles 28 px : faite = vert + coche, en cours = `orange-700` + numéro, à venir = contour ; trait de liaison ; `aria-current="step"` | `etapes-achat.tsx` |
| Récapitulatif | Collant sur ordinateur (`lg:sticky lg:top-6`) ; résumé repliable `<details>` sur téléphone | `panier/page.tsx`, `commande/page.tsx` |

Les nouvelles icônes passent par le dictionnaire (§11) : `ICONES.trier` (ArrowUpDown), `ICONES.moins` (Minus).

![Liste de produits, avant et après, sur téléphone](assets/parcours-achat/avant-apres-boutique.png)

![Fiche produit : la barre d'achat montre le prix dès l'arrivée](assets/parcours-achat/avant-apres-produit.png)

![Panier : sélecteur − n + et étapes](assets/parcours-achat/avant-apres-panier.png)

![Commande : étapes et résumé repliable](assets/parcours-achat/avant-apres-commande.png)

![Boutique sur ordinateur, triée par prix, en stock uniquement](assets/parcours-achat/bureau-boutique.png)

![Fiche produit sur ordinateur avec « Dans le rayon Réseaux »](assets/parcours-achat/bureau-produit.png)

---

## 13. Audience du site (D-029)

La page `/admin/audience` suit les règles des graphiques (§10) et réutilise les briques du tableau financier, rassemblées dans `admin/(connecte)/indicateurs.tsx` :

| Brique | Rôle |
|---|---|
| `RaccourcisPeriode` | Pastilles 7 jours, 30 jours, Ce mois, Mois dernier, Cette année, 12 mois ; celle de la période affichée est pleine (`orange-700`) |
| `Tuile` | Chiffre + évolution ; `format` = `fcfa`, `entier`, `pourcent` ou `decimal` |
| `Evolution` | Flèche + pourcentage vs période précédente, vert ou rouge **et** une flèche (jamais la couleur seule) |
| `Barres` | Barres horizontales d'une série, piste `sable-100` ; `echelle={100}` pour des parts (appareils), sinon relatives au plus grand |

| Bloc | Forme | Pourquoi |
|---|---|---|
| Visites (chiffre de tête) | Grand nombre blanc sur fond brun | Un seul chiffre de tête par écran (§10.2) |
| Visites par jour | Courbe d'une série (`serie-1`, trait 2 px, aire à 10 %) ; ligne verticale pointillée, point de 5 px cerclé de blanc et infobulle au survol et au clavier ; **dernier segment pointillé** quand la période finit aujourd'hui (« journée en cours ») | Une tendance se lit en ligne ; le pointillé évite de croire à une chute alors que la journée n'est pas finie |
| Parcours d'achat | Entonnoir en barres horizontales, toutes en `serie-1` ; la plus forte perte est écrite en rouge `danger` avec une icône ; phrase « Pour 100 visites : … » | Le rouge est un état (« ici on perd des clients »), pas une série |
| Appareils | `Barres` à l'échelle 100, icône par appareil | Des parts d'un tout, sans camembert |
| Heures d'affluence | 24 colonnes CSS ; l'heure de pointe en `serie-2`, les autres en `serie-1` à 60 % ; infobulle au survol et au focus | Repérer d'un coup d'œil quand publier ou répondre |
| Sources | Tableau (visites, part, commandes, conversion) + liste des sites d'origine ; conseil `utm_source` | Des nombres à comparer précisément : un tableau vaut mieux qu'un graphique |
| Produits | Tableau ; signal « Beaucoup vu, peu ajouté » (icône + texte) quand vues ≥ 20 et taux d'ajout < moitié de la moyenne | Pointe les fiches à retravailler (prix, photo, description) |
| Recherches | Liste des plus fréquentes ; recherches **sans résultat** en pastilles `danger` claires | Ce que les clients veulent et ne trouvent pas |

Icônes ajoutées au dictionnaire (§11) : `ICONES.visites` (Footprints), `pagesVues` (Eye), `pagesParVisite` (Files), `conversion` (Target), `rebond` (Undo2), `rechercheVide` (SearchX) ; `ICONES_SOURCE` (Globe, Search, Share2, MousePointerClick, Megaphone) ; `ICONES_APPAREIL` (Smartphone, Tablet, Monitor) ; rubrique `ChartLine`.

Sur l'accueil du back-office, une carte « Visites du site (7 jours) » rappelle le nombre de visites et la conversion ; elle n'apparaît que pour les rôles qui ont accès à l'audience.

*Captures prises avec des données **simulées** (`donnees_demo.py`), pas du trafic réel.*

![Tableau de bord Audience sur ordinateur (données simulées)](assets/audience/tableau-de-bord.png)

![Courbe des visites : survol d'un jour, journée en cours en pointillé (données simulées)](assets/audience/courbe-survol.png)

![Entonnoir : la plus forte perte est signalée (données simulées)](assets/audience/entonnoir.png)

![Sources : tableau, sites d'origine et conseil UTM (données simulées)](assets/audience/sources.png)

![Recherches, dont celles sans résultat (données simulées)](assets/audience/recherches.png)

![Audience sur téléphone (données simulées)](assets/audience/telephone.png)

![Accueil du back-office avec la carte Visites (données simulées)](assets/audience/accueil-carte.png)

---

## 14. Recherche (D-030)

- **Tri « Pertinence »** : première option de « Trier par », **choisie par défaut dès qu'il y a une recherche**. Elle n'est pas proposée sans recherche. Le choix par défaut n'apparaît pas dans l'URL (`/boutique?q=wifi`) ; un autre choix, si (`&tri=prix_asc`).
- La recherche pardonne l'écriture (« wifi » / « Wi-Fi ») et les fautes de frappe. Le titre reste « Résultats pour « imprimente » » : on montre ce que le client a tapé, pas une correction imposée.
- **Résultats approchés** (l'API renvoie `approchee: true`) : le compteur dit « 1 produit proche », et un encadré `sable-100` avec l'icône `ICONES.rechercheApprochee` (SpellCheck, `orange-700`) explique « Aucun produit ne correspond exactement à « … ». Voici les plus proches », avec un lien vers le contact. Jamais pour une recherche exacte, ni quand il n'y a aucun résultat (l'état vide habituel s'affiche).

![« wifi » trouve les produits Wi-Fi, ceux qui le portent dans leur nom d'abord](assets/recherche/wifi-pc.png)

![« imprimente » trouve l'imprimante, au téléphone](assets/recherche/imprimente-tel.png)

![Résultats approchés : le compteur et l'encadré le disent, au téléphone](assets/recherche/approchee-tel.png)

![Résultats approchés sur ordinateur](assets/recherche/approchee-pc.png)

## 15. Pages d'erreur (D-035)

- **Boutique** (`(boutique)/error.tsx`) : titre « Le catalogue est momentanément indisponible », texte rassurant en `ink-muted`, bouton primaire « Réessayer ». Le cadre du site (en-tête, pied de page) reste affiché : le visiteur n'est pas perdu.
- **Back-office** (`admin/(connecte)/error.tsx`) : carte blanche, bouton « Réessayer » (icône `ICONES.annuler`) et lien secondaire « Tableau de bord ».
- **Erreur du gabarit racine** (`global-error.tsx`) : page autonome sur fond `creme`, nom « EM2D Innovation » en `orange-700`, même bouton primaire. Elle ne peut pas compter sur le layout (polices comprises) : elle importe `globals.css` et retombe sur la police système.
- **Référence** (`components/reference-erreur.tsx`) : une ligne `text-sm` `ink-muted` sous le texte, « Référence à communiquer au support : 2152543723 », la valeur en `font-mono` et `select-all` (un clic la sélectionne entière, pour la copier). Elle n'apparaît que pour une erreur serveur (qui a un `digest`).
- Jamais de message technique, de pile d'appels ni de code HTTP brut dans ces pages.

![Page d'erreur de la boutique, API arrêtée, avec sa référence](assets/robustesse/erreur-reference.png)

## 16. En-tête et navigation de la boutique (D-036)

Structure inspirée des grands sites marchands (référence fournie par le fondateur), dessinée avec la charte EM2D. Maquettes validées avant l'intégration.

### 16.1 Ordinateur (≥ 1024 px, `lg`)

![En-tête sur ordinateur](assets/en-tete/pc-en-tete.png)

| Zone | Règle |
|---|---|
| Ligne 1 (`brun`) | logo 34 px · recherche · icônes. Hauteur des contrôles 48 px |
| Recherche | champ blanc arrondi (`rounded-full`), texte d'exemple « Chercher un produit, une marque… » ; **pas de mot « Rechercher »** : bouton rond 40 px `orange-700` avec la loupe (`ICONES.rechercher`), nom lu par les lecteurs d'écran (`aria-label`) |
| Icônes | Contact, Compte, Panier : icône 24 px (trait 1,75) et **nom dessous** en `text-xs` gras ; survol `orange-clair`. Le panier porte une pastille `orange-700` avec le nombre d'articles (lu « Panier, 2 articles ») |
| Ligne 2 | séparée par un filet `white/10`. Onglet **« Tous nos produits »** : 256 px (`w-64`), `orange-700`, majuscules, coins hauts arrondis ; ouvert, il devient `creme` et se prolonge dans la colonne des rayons, de même largeur |
| Liens rapides | Votre portable (`ICONES.portable`), Nouveautés (`nouveautes`), Services (`services`), Promos (`promos`), Aide (`aide`) : majuscules, icône `orange-clair`, répartis à **intervalles égaux** sur toute la largeur restante (`justify-around`) |

### 16.2 Le grand menu « Tous nos produits »

![Menu ouvert sur le rayon Réseaux](assets/en-tete/pc-menu-reseaux.png)

| Colonne | Contenu |
|---|---|
| Rayons (256 px, fond `creme`) | chaque rayon : carré 36 px à son fond pastel (§9.2) + icône à son accent, nom, chevron. Rayon affiché : fond blanc, texte `orange-700`, **bord gauche 4 px `orange-700`**. Dessous, après un filet : « Tous les produits », « Devis entreprise » |
| Sous-catégories (centre, blanc) | titre du rayon (20 px gras) et « Tout le rayon … → » ; grille de 3 colonnes : sous-catégorie (icône `orange-700` + nom en gras), ses 3 produits les plus récents en `ink-muted`, puis « Voir + » `orange-700` |
| Encart (240 px) | fond pastel du rayon, grande icône 48 px, accroche du rayon, bouton primaire « Découvrir », lien « Un doute ? Conseil gratuit avant achat ». Remplace la photo publicitaire de la référence : pas d'image à produire ni à charger |

Le panneau a les coins bas arrondis (`rounded-b-2xl`) et une ombre forte (`shadow-2xl`) : il passe **au-dessus** de la page, sans la pousser.

### 16.3 Téléphone et tablette (< 1024 px)

| | |
|---|---|
| ![Accueil sur téléphone](assets/en-tete/tel-accueil.png) | ![Tiroir ☰ ouvert](assets/en-tete/tel-menu.png) |

- Ligne : ☰, logo 28 px, Compte et Panier (nom dessous) ; Contact passe dans le tiroir sous 640 px.
- **Tiroir** depuis la gauche (88 % de la largeur, 384 px au plus), titre sur fond `brun`, fond de page assombri (`brun/60`). Rayons en accordéon : un seul ouvert à la fois, sous-catégories sur fond `creme` ; puis Tous les produits, les 5 liens rapides et Contact. Toutes les lignes font au moins 44 px.

### 16.4 Nouvelles pages

| Page | Contenu |
|---|---|
| `/aide` | questions fréquentes par rubrique (Commander, Paiement, Livraison et suivi, Entreprises), réponses en `<details>`, encadré `orange-100` « Nous contacter » |
| `/services` | 4 cartes blanches (icône dans le carré pastel du rayon lié, titre, texte, lien « Demander un devis → ») + bandeau `brun` « Demander un devis » |
| `/promos` | état vide franc : icône dans un carré `orange-100`, « Aucune promotion en ce moment », boutons Nouveautés et Devis |

![Page Aide](assets/en-tete/page-aide.png)
![Page Services](assets/en-tete/page-services.png)
![Page Promos](assets/en-tete/page-promos.png)

---

## 17. « Votre portable » (D-039)

Maquettes validées par le fondateur avant l'intégration. Pas de colonne des catégories : la page guide, elle ne liste pas.

### 17.1 Le hero

| Ordinateur | Téléphone |
|---|---|
| ![Hero sur ordinateur](assets/votre-portable/pc-hero.png) | ![Hero sur téléphone](assets/votre-portable/tel-hero.png) |

| Élément | Règle |
|---|---|
| Bloc | `bg-brun`, `rounded-3xl`, grand cercle décoratif `brun-800` en haut à droite (le cercle bas de la maquette a été retiré : il heurtait l'illustration) |
| Pastille | « Votre portable » en `bg-sable text-brun`, majuscules `text-xs` |
| Titre (`h1`) | « Garantie **2 ans** sur tous les ordinateurs PC et Mac neufs », `text-3xl` → `sm:text-5xl`, « 2 ans » en `orange-clair`. Largeur `max-w-2xl` : deux lignes sur ordinateur |
| Boutons | « Trouver mon ordinateur » (primaire, ancre `#guide`) et « Voir tous les modèles » (pilule blanche) |
| Engagements | 3 icônes `orange-clair` + texte `white/80` : garantie, conseil, paiement |
| Illustration (≥ 1024 px) | `ICONES.portable` 288 px trait 0,9 en `orange-clair/90`, macaron rond 128 px `orange-700` « 2 ans garantie » cerclé de `brun` (`ring-8`) |

### 17.2 Les questions : des réponses illustrées comme des cartes produit

![Questions empilées : les réponses données restent au-dessus](assets/votre-portable/pc-enchaine.png)

| Élément | Règle |
|---|---|
| Progression | 5 segments de 6 px : `orange-700` pour les étapes faites et en cours, `border` ensuite ; pastille numérotée (`brun` en cours, `orange-700` + ✓ faite). Sur téléphone, seuls les numéros se voient (les mots restent lus). Une étape faite est un lien qui la rouvre |
| Carte réponse | `rounded-2xl`, bord 2 px `border` ; « image » en `aspect-[4/3]` au fond pastel avec une grande icône (trait 1,25) à son accent (couples §9.2) ; titre gras + phrase `ink-muted` |
| Choisie | bord `orange-700`, ombre, rond ✓ plein `orange-700` en haut à droite. **CSS seul** : `has-checked:` sur la carte (elle contient un radio coché), `group-has-checked:` sur le rond |
| Focus clavier | contour 2 px `orange-700` décalé (`has-focus-visible:`) ; le radio, caché visuellement (`sr-only`), reste focalisable et se pilote aux flèches |
| Grille | 2 colonnes sur téléphone, puis 3, 4 ou 5 selon le nombre de réponses (`lg:`) |
| Enchaînement | **pas de bouton Suivant** : un clic (ou un toucher) sur une réponse fait apparaître la question suivante **dessous**, et la page y descend doucement (`scroll-mt-6`, animation coupée si `prefers-reduced-motion`). Les questions répondues restent au-dessus, la réponse cochée ; leur en-tête passe en `success` avec ✓ et « cliquez sur une autre réponse pour la changer » |
| Clavier | les flèches parcourent les réponses sans rien envoyer ; Entrée, ou le bouton « Valider ce choix » (visible seulement quand il a le focus), envoie |
| Survol | la carte monte de 2 px et son icône grossit (`scale-110`) : elle invite au clic |

![Question sur téléphone](assets/votre-portable/tel-question.png)

### 17.3 Les résultats

![Résultats](assets/votre-portable/pc-resultats.png)

- Carte blanche « Vos réponses » : titre annoncé (`role="status"`) selon le cas : « 5 ordinateurs adaptés à votre demande » (sous-titre « Du moins cher au plus cher »), « Aucun ordinateur ne remplit tous vos critères » (les plus proches suivent), catalogue indisponible, aucun portable en stock. Bouton « Recommencer » et une **pastille par réponse** (`bg-creme`, crayon `orange-700`) qui rouvre la question.
- Carte produit : bord 2 px `orange-700` et badge « Notre conseil » pour la première (la moins chère, s'il y a plusieurs portables adaptés) ; badge blanc Neuf / Reconditionné ; « Correspond à N critères sur 4 » (`success` si 4) ; **les 4 critères** (D-040 : plus de budget), ✓ `success` ou − `ink-muted`, avec « Critère rempli / non rempli » lu par les lecteurs d'écran (jamais la couleur seule) ; disponibilité, prix, « Voir le produit ».
- Encadré `orange-100` « Un doute ? Nos techniciens vous conseillent gratuitement » → contact.

### 17.4 Fiche produit et back-office

| Fiche produit | Back-office |
|---|---|
| ![Fiche d'un portable](assets/votre-portable/fiche-produit.png) | ![Fiche du guide dans le formulaire produit](assets/votre-portable/admin-fiche.png) |

- Sous le titre : pilule « Neuf · Garantie 2 ans » (`orange-100` / `orange-700`, bouclier) ou « Reconditionné et testé par nos techniciens » (`vert-100` / `success`).
- « Caractéristiques » : liste de définitions (`<dl>`) en grille à filets, puis « Conseillé pour » en pastilles `creme` avec l'icône de l'usage.
- Back-office : `<details>` sur fond `creme`, ouvert seulement si le produit a une fiche ; groupes `fieldset` + `legend` pour l'état, le système et les usages.
