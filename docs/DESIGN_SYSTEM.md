# Design system — EM2D Innovation

Ce document répond au livrable de la section 8 du cahier des charges : **analyse comparative des trois palettes, recommandation**, puis les règles visuelles (couleurs, typographie, espacements, composants) que tout le site et le back-office appliquent.

**Décision : palette 1 (Navy / Cream / Coral), avec des règles d'usage strictes pour le Coral.** Voir [DECISIONS.md](DECISIONS.md) (D-003).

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

### 1.4 Recommandation

**Palette 1**, parce qu'elle a le meilleur contraste de base, qu'elle est la préférée du fondateur et que son seul défaut (le Coral en texte) se règle par une règle d'usage simple, sans modifier la couleur de marque.

On emprunte à la palette 3 le **vert foncé #1F7A4D comme couleur sémantique « succès »** (stock disponible, paiement reçu) : il apporte un rappel discret de l'agriculture là où il a un sens.

---

## 2. Couleurs

### 2.1 Couleurs de marque

| Jeton (token) | Valeur | Rôle |
|---|---|---|
| `navy` | `#0B1F3A` | Texte principal, boutons principaux, en-tête, pied de page |
| `navy-800` | `#13294B` | Survol des boutons Navy |
| `cream` | `#F8F5F0` | Fond des sections alternées, cartes produits |
| `white` | `#FFFFFF` | Fond de page, texte sur Navy |
| `coral` | `#FF6B6B` | Accent : bouton secondaire, badge « Nouveau », soulignement actif, illustration |
| `coral-100` | `#FFE5E5` | Fond léger d'un badge ou d'une alerte d'information marketing |

### 2.2 Couleurs neutres et sémantiques

| Jeton | Valeur | Rôle | Contraste sur blanc |
|---|---|---|---|
| `ink-muted` | `#5B6B80` | Texte secondaire (catégorie, date, aide) | 5,44 ✓ |
| `border` | `#E2E8F0` | Bordures, séparateurs (décoratif) | — |
| `success` | `#1F7A4D` | En stock, payé, livré | 5,32 ✓ |
| `warning` | `#B45309` | Stock bas, paiement en attente | 5,02 ✓ |
| `danger` | `#B91C1C` | Rupture, erreur, annulation | 6,47 ✓ |

### 2.3 Règles d'usage (obligatoires)

1. **Le Coral n'est jamais une couleur de texte** sur fond blanc ou Cream.
2. **Un bouton Coral porte un texte Navy**, jamais blanc.
3. **Les liens sont Navy et soulignés**, pas Coral.
4. **Une seule action Coral par écran** au maximum : c'est l'accent, il perd sa force s'il est partout.
5. **Un état n'est jamais signalé par la couleur seule** : toujours une icône ou un mot en plus (« En stock », « Rupture »). Environ 8 % des hommes ont une forme de daltonisme.
6. Le back-office (ERP, CRM) utilise surtout Navy, blanc et neutres ; le Coral y est réservé à l'action principale d'un écran.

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
| Bouton | `primaire` (fond Navy, texte blanc) · `accent` (fond Coral, texte Navy) · `secondaire` (bordure Navy, fond transparent) · `danger` (fond `danger`, texte blanc) | Hauteur minimale 44 px (cible tactile mobile) |
| Champ de saisie | normal · erreur | Libellé toujours visible au-dessus du champ ; message d'erreur sous le champ en `danger` avec icône |
| Carte produit | — | Photo, nom, catégorie (`ink-muted`), prix, badge de disponibilité |
| Badge | `succès` · `alerte` · `danger` · `nouveau` (Coral) | Toujours un mot, jamais une pastille seule |
| Tableau (back-office) | — | Lignes alternées Cream, chiffres alignés à droite, en-têtes figés au défilement |

---

## 6. Ton rédactionnel

Le cahier (section 14.2) note que le ton de la marque n'est pas défini. Proposition **[À VALIDER]** :

- **Vouvoiement** des clients.
- **Phrases courtes et concrètes** : « Livré à Dakar en 48 h » plutôt que « Une logistique performante au service de votre satisfaction ».
- **Pas d'emoji, pas de point d'exclamation** dans l'interface (cohérent avec l'interdiction des emojis décoratifs, section 8).
- **Messages d'erreur utiles** : dire ce qui s'est passé et quoi faire. « Ce numéro Orange Money n'est pas valide. Vérifiez les 9 chiffres. » plutôt que « Erreur ».

---

## 7. Mise en œuvre dans le code

Les jetons sont déclarés une seule fois dans `frontend/src/app/globals.css` (bloc `@theme` de Tailwind CSS v4). Ils deviennent des classes utilisables partout : `bg-navy`, `text-ink-muted`, `bg-coral`, `border-border`…

**Règle :** aucune couleur en dur (`#0B1F3A`, `bg-[#...]`) dans les composants. Si une couleur manque, on l'ajoute d'abord ici, puis dans `globals.css`.
