# Design system — EM2D Innovation

Ce document répond au livrable de la section 8 du cahier des charges : **analyse comparative des trois palettes, recommandation**, puis les règles visuelles (couleurs, typographie, espacements, composants) que tout le site et le back-office appliquent.

**Décision actuelle : structure inspirée de LDLC, identité EM2D** (D-014, qui remplace D-011). L'en-tête est Navy, les actions sont bleues, le fond de page est gris clair avec des cartes blanches, et les catégories sont sur des fonds pastel : c'est l'organisation d'un grand site de matériel informatique (§1.6). Les tons de terre du fondateur (sable, terracotta) signent les promotions : ils gardent l'ancrage sénégalais et évitent de copier LDLC. Voir [DECISIONS.md](DECISIONS.md).

![Palette retenue](assets/palette_retenue.png)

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

### 1.5 Proposition du fondateur et palette retenue

Le fondateur a proposé une palette chaude : brun `#2B1E17`, orange `#E4572E`, sable `#E8D8C3`, crème `#FBF6EE`.

| Combinaison | Ratio | Verdict |
|---|---|---|
| Brun sur crème | 15,01 | ✓ excellent |
| Brun sur sable | 11,56 | ✓ excellent |
| Texte blanc sur orange `#E4572E` | 3,68 | ✗ |
| Orange sur crème | 3,42 | ✗ |
| Brun sur orange | 4,38 | ✗ de justesse |
| Sable sur crème | 1,30 | se distinguent à peine |

**Lecture.** Les fonds et le texte sont excellents ; l'orange, comme le Coral, est trop clair pour porter du texte. Surtout, une palette entièrement terreuse évoque l'artisanat, le café ou la cosmétique plus que la technologie : risqué pour une boutique de routeurs et de SSD dont le cahier demande un style « Stripe, Vercel, Microsoft, Linear ».

**Palette retenue : un mélange.**
- **Navy `#0B1F3A`** reste la couleur principale (texte, en-tête, bouton principal) : le sérieux technologique.
- **Crème `#FBF6EE`** (fondateur) remplace le Cream de la palette 1 : même contraste (15,35:1 avec le Navy), plus chaleureux.
- **Sable `#E8D8C3`** (fondateur) pour les touches : bordures de cartes, sections, texte d'accent sur fond Navy. Il évoque la terre et l'agriculture.
- **Terracotta `#B5401D`** : l'orange du fondateur assombri pour passer le contraste. Texte blanc dessus = 5,65:1 ✓, contre 3,68:1 pour l'orange d'origine et 2,78:1 pour le Coral.

Le brun `#2B1E17` n'est pas retenu : à côté du Navy, deux couleurs très foncées se font concurrence.

> §1.## 2. Couleurs

### 2.1 Couleurs de marque

| Jeton (token) | Valeur | Rôle |
|---|---|---|
| `navy` | `#0B1F3A` | Texte principal, titres, en-tête, pied de page |
| `navy-800` | `#13294B` | Survol sur fond Navy (menus) |
| `bleu` | `#0A4D9C` | **Action principale** (« Ajouter au panier », « Commander »), liens |
| `bleu-700` | `#083D7D` | Survol des boutons Bleus (texte blanc : 10,64:1) |
| `ciel` | `#0096C8` | Bleu « tech » : texte ou icône **sur fond Navy uniquement**, décor (filets, graphiques) |
| `ciel-700` | `#00729A` | Texte bleu clair sur fond blanc (prix barré, info) |
| `ciel-100` | `#DFF1F7` | Fond pastel : carte catégorie, encadré d'information, survol d'un bouton blanc |
| `lavande` | `#ECE8F6` | Fond pastel : carte catégorie |
| `surface` | `#F4F5F7` | **Fond de page** (les cartes blanches ressortent dessus) |
| `white` | `#FFFFFF` | Cartes, texte sur Navy, Bleu et Terracotta |
| `cream` | `#FBF6EE` | Fond des photos produits, carte catégorie |
| `sand` | `#E8D8C3` | **Pastille promotion sur fond Navy** (texte Navy), bordures chaudes |
| `terracotta` | `#B5401D` | **Promotion** : badge « Promo », « Nouveau », prix promotionnel |
| `terracotta-700` | `#9A3517` | Survol d'un bouton Terracotta (rare) |
| `terracotta-100` | `#F7E4DB` | Fond d'un badge Terracotta (texte Terracotta : 4,60:1), carte catégorie |

### 2.2 Couleurs neutres et sémantiques

| Jeton | Valeur | Rôle | Sur blanc | Sur surface |
|---|---|---|---|---|
| `ink-muted` | `#5B6B80` | Texte secondaire (catégorie, date, aide) | 5,44 ✓ | 4,99 ✓ |
| `border` | `#E2E8F0` | Séparateurs neutres | — | — |
| `success` | `#1F7A4D` | En stock, payé, livré | 5,32 ✓ | 4,87 ✓ |
| `warning` | `#B45309` | Stock bas, paiement en attente | 5,02 ✓ | 4,60 ✓ |
| `danger` | `#B91C1C` | Rupture, erreur, annulation | 6,47 ✓ | 5,93 ✓ |

### 2.3 Tableau des combinaisons

Ratios calculés avec la formule WCAG (luminance relative), seuil 4,5:1 pour le texte courant.

| Texte ↓ / Fond → | Blanc | Surface | Crème | Sable | Navy | Bleu | Ciel-100 | Lavande | Terracotta-100 |
|---|---|---|---|---|---|---|---|---|---|
| **Navy** | 16,52 ✓ | 15,14 ✓ | 15,35 ✓ | 11,83 ✓ | — | 2,01 ✗ | 14,21 ✓ | 13,72 ✓ | 13,43 ✓ |
| **Blanc** | — | — | — | — | 16,52 ✓ | 8,22 ✓ | — | — | — |
| **Bleu** | 8,22 ✓ | 7,54 ✓ | 7,64 ✓ | 5,89 ✓ | 2,01 ✗ | — | 7,07 ✓ | 6,83 ✓ | 6,68 ✓ |
| **Ciel** | 3,39 ✗ | 3,11 ✗ | 3,15 ✗ | 2,43 ✗ | 4,87 ✓ | ✗ | ✗ | ✗ | ✗ |
| **Ciel-700** | 5,42 ✓ | 4,97 ✓ | 5,04 ✓ | 3,88 ✗ | 3,05 ✗ | ✗ | 4,66 ✓ | 4,50 ✓ | 4,41 ✗ |
| **Terracotta** | 5,65 ✓ | 5,18 ✓ | 5,25 ✓ | 4,05 ✗ | 2,92 ✗ | ✗ | 4,86 ✓ | 4,69 ✓ | 4,60 ✓ |
| **Gris `ink-muted`** | 5,44 ✓ | 4,99 ✓ | 5,06 ✓ | 3,90 ✗ | 3,04 ✗ | ✗ | 4,68 ✓ | 4,52 ✓ | 4,42 ✗ |
| **Sable** | — | — | — | — | 11,83 ✓ | 5,89 ✓ | — | — | — |

### 2.4 Règles d'usage (obligatoires)

1. **Bouton principal = Bleu, texte blanc**, survol `bleu-700`. Une seule action principale par zone.
2. **Sur fond Navy** : bouton Bleu, ou bouton **blanc à texte Navy** ; texte d'accent en **Sable** ou **Ciel**. Jamais de texte Bleu ni Terracotta sur Navy (2,01 et 2,92:1).
3. **Le Ciel `#0096C8` ne porte jamais de texte blanc** (3,39:1) et ne s'écrit pas sur fond clair : sur blanc, utiliser `ciel-700`.
4. **Les liens sont Bleus et soulignés.**
5. **Terracotta = promotion uniquement** (badge « Promo », « Nouveau », prix promotionnel). Ce n'est plus la couleur du bouton principal, et ce n'est **jamais** un état.
6. **Cartes pastel** (ciel-100, lavande, crème, terracotta-100) : texte **Navy** uniquement ; le gris `ink-muted` y est trop juste.
7. **Un état n'est jamais signalé par la couleur seule** : toujours un mot (« En stock », « Rupture »). Environ 8 % des hommes ont une forme de daltonisme.
8. **Erreur = `danger` + icône + texte**, pour la distinguer du Terracotta.
9. **Sur fond Sable, tout le texte est Navy.**

### 2.5 Répartition : la règle 60 / 30 / 10

| Part de l'écran | Couleurs | Où |
|---|---|---|
| ~60 % | Surface, blanc, pastels | Fond de page, cartes, catégories |
| ~30 % | Navy | Texte, titres, en-tête, pied de page |
| ~10 % | Bleu (actions), Terracotta et Sable (promotions) | Boutons, liens, badges |

La retenue fait l'effet « premium ». Le caractère vient aussi de **photos produits homogènes** (fond Crème uni, même cadrage) et d'**espaces généreux** (96 px entre sections), pas de couleurs supplémentaires.

![Palette retenue](assets/palette_retenue.png)

---

nder un devis »), badge « Nouveau » |
| `terracotta-700` | `#9A3517` | Survol des boutons Terracotta (texte blanc : 7,25:1) |
| `terracotta-100` | `#F7E4DB` | Fond léger d'un badge Terracotta (texte Terracotta dessus : 4,60:1) |

### 2.2 Couleurs neutres et sémantiques

| Jeton | Valeur | Rôle | Sur blanc | Sur crème |
|---|---|---|---|---|
| `ink-muted` | `#5B6B80` | Texte secondaire (catégorie, date, aide) | 5,44 ✓ | 5,06 ✓ |
| `border` | `#E2E8F0` | Séparateurs neutres (back-office) | — | — |
| `success` | `#1F7A4D` | En stock, payé, livré | 5,32 ✓ | 4,94 ✓ |
| `warning` | `#B45309` | Stock bas, paiement en attente | 5,02 ✓ | 4,67 ✓ |
| `danger` | `#B91C1C` | Rupture, erreur, annulation | 6,47 ✓ | 6,01 ✓ |

### 2.3 Tableau des combinaisons

| Texte ↓ / Fond → | Blanc | Crème | Sable | Navy | Terracotta |
|---|---|---|---|---|---|
| **Navy** | 16,52 ✓ | 15,35 ✓ | 11,83 ✓ | — | 2,92 ✗ |
| **Blanc** | — | — | — | 16,52 ✓ | 5,65 ✓ |
| **Sable** | — | — | — | 11,83 ✓ | — |
| **Terracotta** | 5,65 ✓ | 5,25 ✓ | 4,05 ✗ | 2,92 ✗ | — |
| **Gris `ink-muted`** | 5,44 ✓ | 5,06 ✓ | 3,90 ✗ | — | — |

### 2.4 Règles d'usage (obligatoires)

1. **Bouton Terracotta = texte blanc.** Survol en `terracotta-700`.
2. **Jamais de Terracotta sur fond Navy** (2,92:1), ni en texte ni en bouton isolé : sur fond Navy, l'accent est le **Sable** (texte) ou un bouton **blanc à texte Navy**. Exception tolérée : un bouton Terracotta à texte blanc dans un bandeau Navy, car c'est le texte du bouton (5,65:1) qui doit être lisible.
3. **Sur fond Sable, tout le texte est Navy** : ni gris secondaire, ni Terracotta.
4. **Les liens sont Navy et soulignés**, jamais Terracotta (on les confondrait avec un bouton).
5. **Une seule action Terracotta par écran** : c'est l'accent, il perd sa force s'il est partout.
6. **Terracotta et rouge d'erreur sont proches** : le Terracotta n'est **jamais** utilisé pour un état. Une erreur est toujours en `danger` **avec une icône et un texte**.
7. **Un état n'est jamais signalé par la couleur seule** : toujours un mot (« En stock », « Rupture »). Environ 8 % des hommes ont une forme de daltonisme.
8. **Sable et Crème côte à côte se distinguent mal** (1,30:1) : séparer par une bordure ou par du blanc.
9. Le back-office utilise surtout Navy, blanc et neutres ; le Terracotta y est réservé à l'action principale d'un écran.

### 2.5 Répartition : la règle 60 / 30 / 10

| Part de l'écran | Couleurs | Où |
|---|---|---|
| ~60 % | Blanc et Crème | Fonds |
| ~30 % | Navy (et Sable en touche) | Texte, titres, en-tête, pied de page, bordures |
| ~10 % | Terracotta | L'action principale, un badge |

La retenue fait l'effet « premium ». Le caractère vient aussi de **photos produits homogènes** (fond Crème uni, même cadrage) et d'**espaces généreux** (96 px entre sections), pas de couleurs supplémentaires.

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
| Bouton | `primaire` (fond Bleu, texte blanc) · `secondaire` (fond blanc, texte Navy, bordure `border`) · `promo` (fond Terracotta, texte blanc, rare) · `danger` (fond `danger`, texte blanc, icône) | Forme pilule (`rounded-full`) comme LDLC ; hauteur minimale 44 px (cible tactile mobile) |
| Champ de saisie | normal · erreur | Libellé toujours visible au-dessus du champ ; message d'erreur sous le champ en `danger` avec icône |
| Carte produit | — | Fond blanc sur fond `surface`, photo sur fond Crème, nom, catégorie (`ink-muted`), prix Navy (promotion en Terracotta), badge de disponibilité, bouton Bleu |
| Carte catégorie | — | Fond pastel (ciel-100, lavande, crème, terracotta-100), texte Navy, sans bordure |
| Badge | `succès` · `alerte` · `danger` · `nouveau` (fond `terracotta-100`, texte Terracotta) | Toujours un mot, jamais une pastille seule |
| Disponibilité (étape 4) | « En stock » (`success`) · « Plus que N en stock » (`warning`, N ≤ 3) · « Rupture de stock » (`danger`) | Texte en gras + pastille décorative (`aria-hidden`) ; composant `disponibilite.tsx`. En rupture, le bouton « Ajouter au panier » est remplacé par un lien vers le contact (D-022) |
| Tableau (back-office) | — | Lignes alternées `surface`, chiffres alignés à droite, en-têtes figés au défilement |

---

## 6. Ton rédactionnel

Le cahier (section 14.2) note que le ton de la marque n'est pas défini. Proposition **[À VALIDER]** :

- **Vouvoiement** des clients.
- **Phrases courtes et concrètes** : « Livré à Dakar en 48 h » plutôt que « Une logistique performante au service de votre satisfaction ».
- **Pas d'emoji, pas de point d'exclamation** dans l'interface (cohérent avec l'interdiction des emojis décoratifs, section 8).
- **Messages d'erreur utiles** : dire ce qui s'est passé et quoi faire. « Ce numéro Orange Money n'est pas valide. Vérifiez les 9 chiffres. » plutôt que « Erreur ».

---

## 7. Mise en œuvre dans le code

Les jetons sont déclarés une seule fois dans `frontend/src/app/globals.css` (bloc `@theme` de Tailwind CSS v4). Ils deviennent des classes utilisables partout : `bg-navy`, `bg-bleu`, `text-ink-muted`, `bg-ciel-100`, `bg-terracotta`…

**Règle :** aucune couleur en dur (`#0B1F3A`, `bg-[#...]`) dans les composants. Si une couleur manque, on l'ajoute d'abord ici, puis dans `globals.css`.

**Composants : shadcn/ui (étape 2, D-019).** Les composants sont copiés dans `frontend/src/components/ui/` par `npx shadcn@latest add <nom>` : ils appartiennent au projet et sont adaptés à la charte.

| Rôle shadcn (`globals.css`, `:root`) | Jeton EM2D |
|---|---|
| `--primary` / `--primary-foreground` | `bleu` / blanc |
| `--background`, `--muted` | `surface` |
| `--foreground` | `navy` |
| `--secondary`, `--accent` | `ciel-100` |
| `--muted-foreground` | `ink-muted` |
| `--destructive` | `danger` |
| `--border` / `--input` / `--ring` | `#e2e8f0` / `#cbd5e1` / `bleu` |
| `--chart-1` à `--chart-5` | bleu, ciel, terracotta, success, warning (tableaux de bord) |

Adaptations faites dans les composants :
- `Button` : pilule (`rounded-full`), **44 px** minimum (`min-h-11`), variante `promo` (terracotta) pour l'appel « Commander » ;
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

Le logo est du **texte mis en forme** : « EM » + carré terracotta « 2 » + « D », puis le sous-titre. Toutes les mesures sont relatives à la taille du mot (1 em) :

| Élément | Règle |
|---|---|
| Mot « EM²D » | Space Grotesk 700, approche (espacement des lettres) −0,03 em |
| Carré « 2 » | côté 0,42 em, coins arrondis à 22 % du côté, calé en haut, terracotta `#b5401d`, chiffre blanc à 72 % du côté |
| Sous-titre | Inter 600, majuscules, 0,22 em (jamais moins de 10 px), espacement 0,42 em, à 0,14 em sous le mot |

### 8.2 Variantes

| Variante | Fond | Mot | Sous-titre | Où |
|---|---|---|---|---|
| `clair` | blanc, surface | Navy `#0b1f3a` | Bleu `#0a4d9c` | connexion au back-office, documents |
| `sombre` | Navy | blanc | `ciel-clair` `#5cc8ec` | en-tête et pied de la boutique, menu du back-office |

Le sous-titre change selon l'espace : « Innovation » (boutique), « Back-office » (administration).

### 8.3 Tailles et marges

- **Taille minimale** du mot : 24 px à l'écran. En dessous, on utilise l'icône « E² ».
- **Zone de protection** : autour du logo, laisser vide au moins la hauteur du carré « 2 » (0,42 em). Pas de texte ni de bord plus proche.
- Tailles actuelles : en-tête boutique 28 px (mobile) / 32 px, menu du back-office 28 px, pied de page 24 px, connexion 30 px.

### 8.4 Icône « E² »

Tuile Navy (coins à 22 %), « E » blanc, carré terracotta « 2 » en haut à droite. Lettres dessinées en formes SVG (pas de police) : rendu identique partout. Fichiers dans `src/app/` : `icon.svg`, `favicon.ico` (16, 32, 48 px) et `apple-icon.png` (180 px, fond plein, car iOS arrondit lui-même les coins).

### 8.5 À ne pas faire

- Changer les couleurs du carré ou du mot en dehors des deux variantes.
- Déformer (étirer), ajouter une ombre ou un contour.
- Poser la variante `clair` sur fond Navy, ou `sombre` sur fond clair.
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

![Accueil de la boutique après la passe de design](assets/design-boutique/accueil-bureau.png)

### 9.1 Structure des pages

| Zone | Contenu |
|---|---|
| Bandeau haut (`navy-800`, 12 px) | livraison, paiement, conseil ; seul le premier reste sur mobile |
| En-tête (`navy`) | logo, recherche, Boutique, Contact, Compte, Panier |
| Barre de rayons | « Tous les produits » + chaque rayon avec son icône (`ciel-clair`) ; défile horizontalement sur mobile |
| Accueil | bannière (2/3) + deux tuiles (1/3) → barre de réassurance → rayons → nouveautés → bandeau entreprises |
| Catalogue | colonne de catégories (ordinateur) ou pastilles qui défilent (mobile) ; grille 1 / 2 / 3 colonnes |
| Fiche produit | fil d'Ariane Accueil › Rayon › Catégorie ; visuel carré ; bloc prix + disponibilité + panier ; engagements |
| Pied de page | marque, rayons, aide, paiement et livraison (pastilles Espèces, Wave, Orange Money, Virement), barre © |

### 9.2 Identité des rayons (`src/lib/rayons.ts`)

| Rayon | Icône | Fond | Accent | Contraste accent/fond |
|---|---|---|---|---|
| Informatique | `Monitor` | `ciel-100` | `bleu` | 7,07:1 |
| Réseaux | `Network` | `lavande` | `lavande-700` `#4b3f8f` | 7,25:1 |
| Bureautique | `Printer` | `cream` | `terracotta` | 5,25:1 |
| Agriculture | `Sprout` | `vert-100` `#e3f1e8` | `success` | 4,56:1 |

Chaque sous-catégorie a sa propre icône (Laptop, HardDrive, Router, Wifi, Droplets…) et hérite des couleurs de son rayon. Une catégorie inconnue reçoit `Package` sur fond `surface`.

### 9.3 Visuel produit (`VisuelProduit`)

- Avec photo : `object-contain` sur fond blanc, léger zoom au survol de la carte.
- Sans photo : fond pastel du rayon, deux cercles blancs en filigrane, icône Lucide trait 1,25. Tailles : `carte` (80 px), `fiche` (160 px), `vignette` (32 px). Décoratif : `aria-hidden`, le nom du produit est toujours écrit à côté.

### 9.4 Carte produit

Carte blanche, bord `border`, coins 16 px, s'élève au survol. Visuel 16:9 sur petit téléphone, 4:3 dès 420 px ; marque (majuscules, 12 px) ; nom sur deux lignes maximum (hauteur réservée pour aligner les prix) ; disponibilité ; prix 20 px gras ; bouton rond « ajouter » 44 px (cible tactile suffisante). Toute la carte est cliquable (lien étiré), le bouton reste au-dessus (`z-10`).

![Catalogue sur un téléphone de 360 px](assets/design-boutique/rayon-mobile-360.png)
