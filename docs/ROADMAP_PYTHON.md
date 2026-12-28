# ROADMAP PYTHON — Apprendre Python en construisant EM2D Innovation

Ce document est le **fichier d'apprentissage du langage** du projet (cahier des charges, section 9).
Python est le langage du backend : l'API (FastAPI), la validation (Pydantic), la base de données (SQLAlchemy, Alembic), l'analyse de données (pandas) et plus tard les agents IA.

**Règle de ce fichier :** chaque notion suit le même plan, demandé par la section 9.3 du cahier :

1. **Le concept** : ce que c'est
2. **Pourquoi dans EM2D** : où on s'en sert dans le projet
3. **Comment ça marche** : l'explication
4. **Exemple** : du code à recopier et exécuter
5. **Exercices** : à faire seul, avec une correction cachée (clique sur « Correction »)

Tous les exemples utilisent les données du projet : produits, stock, commandes, prix en FCFA.
Quand une nouvelle notion Python apparaît dans le code du projet, elle est ajoutée ici (règle de livraison 9.2).

> **Prérequis :** Python installé et un environnement virtuel activé (voir [PREREQUIS_INSTALLATION.md](PREREQUIS_INSTALLATION.md)).
> Pour exécuter un exemple : copie-le dans un fichier `essai.py`, puis lance `python essai.py`.
> Pour tester une ligne rapidement : tape `python` dans le terminal (on obtient `>>>`), et `exit()` pour sortir.

---

## Sommaire et progression

| Niveau | Notions | Utilisé dans l'étape du projet |
|---|---|---|
| **1. Les bases** | [1.1 Variables et types](#11-variables-et-types) · [1.2 Chaînes et f-strings](#12-chaînes-de-caractères-et-f-strings) · [1.3 Conditions](#13-conditions) · [1.4 Boucles](#14-boucles) | Partout |
| **2. Les structures de données** | [2.1 Listes](#21-listes) · [2.2 Dictionnaires](#22-dictionnaires) · [2.3 Tuples et ensembles](#23-tuples-et-ensembles) · [2.4 Compréhensions](#24-compréhensions) | Partout |
| **3. Organiser son code** | [3.1 Fonctions](#31-fonctions) · [3.2 Annotations de type](#32-annotations-de-type-type-hints) · [3.3 Modules et paquets](#33-modules-et-paquets) · [3.4 Exceptions](#34-exceptions) | Étape 0 |
| **4. Programmation orientée objet** | [4.1 Classes](#41-classes-et-objets) · [4.2 Dataclasses](#42-dataclasses) · [4.3 Héritage](#43-héritage) · [4.4 Enum](#44-enum) | Étapes 1-2 (modèles) |
| **5. Données métier** | [5.1 Decimal pour l'argent](#51-decimal--calculer-avec-de-largent) · [5.2 Dates](#52-dates-et-heures) · [5.3 Fichiers, JSON, CSV](#53-fichiers-json-et-csv) | Étapes 2-3 (ERP, factures) |
| **6. Python avancé** | [6.1 Décorateurs](#61-décorateurs) · [6.2 Gestionnaires de contexte](#62-gestionnaires-de-contexte-with) · [6.3 Générateurs](#63-générateurs-yield) · [6.4 async/await](#64-programmation-asynchrone-asyncawait) | Étape 1 (FastAPI) |
| **7. Les outils du projet** | [7.1 Pydantic](#71-pydantic--valider-les-données) · [7.2 pytest](#72-pytest--tester-les-règles-métier) · [7.3 SQLAlchemy](#73-sqlalchemy--parler-à-postgresql) · [7.4 Alembic](#74-alembic--faire-évoluer-la-base) · [7.5 FastAPI](#75-fastapi--construire-lapi) | Étapes 1 à 4 |
| **8. Analyse de données** | [8.1 pandas](#81-pandas--analyser-les-ventes) | Étape 5 (Analytics) |
| **Fil rouge** | [Mini-projet : gestion de stock en console](#fil-rouge--mini-projet-gestion-de-stock) | Prépare l'ERP |

Conseil de rythme : un niveau par semaine, en faisant **tous** les exercices. Ne passe à FastAPI (7.5) qu'après avoir fait le fil rouge.

---

# Niveau 1 — Les bases

## 1.1 Variables et types

**Le concept.** Une variable est un nom qui désigne une valeur. Chaque valeur a un *type* : nombre entier (`int`), nombre à virgule (`float`), texte (`str`), vrai/faux (`bool`), ou « rien » (`None`).

**Pourquoi dans EM2D.** Une fiche produit, c'est un nom (`str`), une quantité en stock (`int`), un indicateur de disponibilité (`bool`)…

**Comment ça marche.** On crée une variable avec `=`. Python devine le type tout seul. `type(x)` affiche le type.

```python
nom = "Routeur TP-Link Archer C6"   # str
stock = 12                           # int
poids_kg = 0.85                      # float
disponible = True                    # bool
fournisseur = None                   # None : pas encore renseigné

print(type(stock))        # <class 'int'>
print(stock * 2)          # 24
print(10 / 3)             # 3.3333333333333335 (division : toujours un float)
print(10 // 3)            # 3  (division entière)
print(10 % 3)             # 1  (reste de la division, « modulo »)
print(int("25") + 5)      # 30 : conversion texte -> entier
```

> **Piège :** `"25" + 5` provoque une erreur. Python ne mélange pas texte et nombre sans conversion explicite.

**Exercices**

1. Crée les variables d'un SSD : nom `"SSD Samsung 1 To"`, prix `65000` (FCFA), stock `7`. Affiche la valeur totale du stock (prix × stock).
2. Un client paie `100000` FCFA pour des souris à `7500` FCFA. Combien de souris peut-il acheter, et combien reste-t-il ?

<details><summary>Correction</summary>

```python
# 1
nom = "SSD Samsung 1 To"
prix = 65000
stock = 7
print(prix * stock)              # 455000

# 2
budget = 100000
prix_souris = 7500
print(budget // prix_souris)     # 13 souris
print(budget % prix_souris)      # 2500 FCFA restants
```
</details>

## 1.2 Chaînes de caractères et f-strings

**Le concept.** Une chaîne (`str`) est un texte. Une *f-string* (préfixe `f`) permet d'insérer des variables dans un texte entre `{}`.

**Pourquoi dans EM2D.** Afficher un prix, générer une référence produit (`INF-0042`), composer un message de suivi de commande.

```python
nom = "Onduleur APC 650VA"
prix = 48500

print(f"{nom} : {prix} FCFA")                 # Onduleur APC 650VA : 48500 FCFA
print(f"{prix:,} FCFA".replace(",", " "))     # 48 500 FCFA (séparateur de milliers)
print(f"INF-{42:04d}")                         # INF-0042 (complète avec des zéros)

# Méthodes utiles
print(nom.upper())                 # ONDULEUR APC 650VA
print(nom.lower())                 # onduleur apc 650va
print("  ssd  ".strip())           # "ssd" : retire les espaces autour
print(nom.startswith("Ond"))       # True
print("apc" in nom.lower())        # True : recherche insensible à la casse
print("a,b,c".split(","))          # ['a', 'b', 'c']
print(" | ".join(["Réseaux", "Routeurs"]))  # Réseaux | Routeurs
```

**Exercices**

1. À partir de `categorie = "reseaux"` et `numero = 7`, produis la référence `RES-0007` (3 premières lettres en majuscules).
2. Écris le message `Bonjour Awa, votre commande CMD-0153 est expédiée.` avec des variables `client`, `numero`, `statut`.

<details><summary>Correction</summary>

```python
categorie = "reseaux"
numero = 7
print(f"{categorie[:3].upper()}-{numero:04d}")   # RES-0007
# categorie[:3] = les 3 premiers caractères (« découpage » ou slicing)

client, numero, statut = "Awa", 153, "expédiée"
print(f"Bonjour {client}, votre commande CMD-{numero:04d} est {statut}.")
```
</details>

## 1.3 Conditions

**Le concept.** `if / elif / else` exécute un bloc de code selon qu'une condition est vraie ou fausse. **L'indentation (4 espaces) délimite les blocs** : c'est obligatoire en Python.

**Pourquoi dans EM2D.** Exigence ERP-10 : alerte de stock bas. ECO-06 : frais de livraison selon la zone.

```python
stock = 3
seuil_alerte = 5

if stock == 0:
    print("RUPTURE")
elif stock <= seuil_alerte:
    print("Stock bas : réapprovisionner")
else:
    print("Stock OK")

# Opérateurs : ==  !=  <  <=  >  >=  and  or  not
zone = "Dakar"
montant = 120000
livraison_gratuite = zone == "Dakar" and montant >= 100000
print(livraison_gratuite)    # True

# Expression conditionnelle sur une ligne
etat = "disponible" if stock > 0 else "épuisé"
```

**Exercices**

1. Écris le calcul des frais de livraison : Dakar = 1 500 FCFA, Thiès = 2 500, autre zone = 4 000. Gratuit à Dakar à partir de 100 000 FCFA d'achat.

<details><summary>Correction</summary>

```python
zone = "Thiès"
montant = 80000

if zone == "Dakar" and montant >= 100000:
    frais = 0
elif zone == "Dakar":
    frais = 1500
elif zone == "Thiès":
    frais = 2500
else:
    frais = 4000
print(f"Frais : {frais} FCFA")
```
</details>

## 1.4 Boucles

**Le concept.** `for` répète une action pour chaque élément d'une collection. `while` répète tant qu'une condition est vraie. `break` sort de la boucle, `continue` passe à l'élément suivant.

**Pourquoi dans EM2D.** Parcourir les lignes d'une commande pour calculer le total, parcourir le catalogue pour trouver les ruptures.

```python
prix_lignes = [65000, 7500, 7500, 48500]

total = 0
for prix in prix_lignes:
    total += prix          # équivaut à total = total + prix
print(total)               # 128500

for i in range(3):         # 0, 1, 2
    print(f"Ligne {i}")

# enumerate donne la position ET la valeur
for position, prix in enumerate(prix_lignes, start=1):
    print(f"{position}. {prix} FCFA")

# while : simuler des ventes jusqu'à épuisement
stock = 3
while stock > 0:
    stock -= 1
    print(f"Vendu, reste {stock}")
```

**Exercices**

1. Avec `stocks = [12, 0, 4, 0, 25]`, compte combien de produits sont en rupture.
2. Affiche la table des prix d'une clé USB à 4 500 FCFA pour 1 à 10 unités.

<details><summary>Correction</summary>

```python
stocks = [12, 0, 4, 0, 25]
ruptures = 0
for s in stocks:
    if s == 0:
        ruptures += 1
print(ruptures)    # 2  (version courte : stocks.count(0))

for quantite in range(1, 11):
    print(f"{quantite} x 4500 = {quantite * 4500} FCFA")
```
</details>

---

# Niveau 2 — Les structures de données

## 2.1 Listes

**Le concept.** Une liste (`list`) est une suite **ordonnée et modifiable** d'éléments, entre `[]`.

**Pourquoi dans EM2D.** Le panier, les lignes d'une commande, les résultats d'une recherche.

```python
panier = ["SSD 1 To", "Souris"]
panier.append("Clavier")        # ajoute à la fin
panier.remove("Souris")         # retire la première occurrence
print(panier[0])                # SSD 1 To   (les positions commencent à 0)
print(panier[-1])               # Clavier    (-1 = dernier)
print(len(panier))              # 2
print("Clavier" in panier)      # True

prix = [65000, 7500, 48500]
print(sum(prix), min(prix), max(prix))    # 121000 7500 65000
print(sorted(prix))                       # [7500, 48500, 65000] (nouvelle liste)
print(sorted(prix, reverse=True))         # du plus cher au moins cher
print(prix[0:2])                          # [65000, 7500] (découpage)
```

## 2.2 Dictionnaires

**Le concept.** Un dictionnaire (`dict`) associe des **clés** à des **valeurs**, entre `{}`. On accède à une valeur par sa clé, pas par une position.

**Pourquoi dans EM2D.** C'est la forme naturelle d'une fiche produit, et c'est exactement le format JSON que l'API enverra au frontend.

```python
produit = {
    "reference": "RES-0007",
    "nom": "Switch 8 ports",
    "categorie": "Réseaux",
    "prix_vente": 22000,
    "stock": 4,
}

print(produit["nom"])                       # Switch 8 ports
produit["stock"] = 6                        # modifier
produit["marque"] = "TP-Link"               # ajouter
print(produit.get("garantie", "non précisée"))  # valeur par défaut si clé absente

for cle, valeur in produit.items():
    print(f"{cle} = {valeur}")

# Une liste de dictionnaires = un petit catalogue
catalogue = [
    {"nom": "SSD 1 To", "categorie": "Informatique", "prix": 65000, "stock": 7},
    {"nom": "Routeur", "categorie": "Réseaux", "prix": 35000, "stock": 0},
    {"nom": "Imprimante", "categorie": "Bureautique", "prix": 120000, "stock": 2},
]
```

> **Piège :** `produit["garantie"]` lève une erreur `KeyError` si la clé n'existe pas. Utilise `.get()` quand la clé peut manquer.

## 2.3 Tuples et ensembles

**Le concept.**
- Un **tuple** `( )` est une liste **non modifiable**. Utile pour des valeurs qui vont ensemble et ne changent pas.
- Un **ensemble** (`set`) `{ }` contient des éléments **uniques**, sans ordre.

**Pourquoi dans EM2D.** Un ensemble évite les doublons (exigence CRM-06 : identité client unique). Un tuple représente par exemple une paire (latitude, longitude) d'une zone de livraison.

```python
coordonnees_dakar = (14.6928, -17.4467)
lat, lon = coordonnees_dakar        # « déballage » (unpacking)

emails = ["awa@ex.sn", "moussa@ex.sn", "awa@ex.sn"]
uniques = set(emails)
print(len(uniques))                 # 2 : le doublon a disparu

categories_a = {"Informatique", "Réseaux"}
categories_b = {"Réseaux", "Agriculture"}
print(categories_a & categories_b)  # {'Réseaux'} : intersection
print(categories_a | categories_b)  # union des deux
```

## 2.4 Compréhensions

**Le concept.** Une *compréhension* construit une liste (ou un dict) en une ligne à partir d'une autre collection, avec un filtre optionnel.

**Pourquoi dans EM2D.** Filtrer le catalogue (ECO-03), extraire une colonne, construire un index. On en verra partout.

```python
catalogue = [
    {"nom": "SSD 1 To", "categorie": "Informatique", "prix": 65000, "stock": 7},
    {"nom": "Routeur", "categorie": "Réseaux", "prix": 35000, "stock": 0},
    {"nom": "Imprimante", "categorie": "Bureautique", "prix": 120000, "stock": 2},
]

# [expression for element in collection if condition]
noms = [p["nom"] for p in catalogue]
en_stock = [p for p in catalogue if p["stock"] > 0]
moins_de_100k = [p["nom"] for p in catalogue if p["prix"] < 100000]

# compréhension de dictionnaire : {clé: valeur for ...}
prix_par_nom = {p["nom"]: p["prix"] for p in catalogue}
print(prix_par_nom["Routeur"])     # 35000

valeur_stock = sum(p["prix"] * p["stock"] for p in catalogue)
print(valeur_stock)                # 695000
```

**Exercices (niveau 2)**

Avec le `catalogue` ci-dessus :
1. Donne la liste des noms des produits en rupture.
2. Construis un dictionnaire `{categorie: nombre de produits}`.
3. Trie le catalogue du moins cher au plus cher et affiche les noms.

<details><summary>Correction</summary>

```python
# 1
print([p["nom"] for p in catalogue if p["stock"] == 0])   # ['Routeur']

# 2
compte = {}
for p in catalogue:
    compte[p["categorie"]] = compte.get(p["categorie"], 0) + 1
print(compte)

# 3 : key= indique sur quoi trier ; lambda est une mini-fonction anonyme
for p in sorted(catalogue, key=lambda p: p["prix"]):
    print(p["nom"])
```
</details>

---

# Niveau 3 — Organiser son code

## 3.1 Fonctions

**Le concept.** Une fonction est un bloc de code nommé et réutilisable. Elle reçoit des **paramètres** et renvoie un résultat avec `return`.

**Pourquoi dans EM2D.** Chaque règle métier (calcul de marge, de TVA, de frais de livraison) devient une fonction, qu'on peut tester seule (section 6.6 du cahier).

```python
def calculer_marge(prix_achat, prix_vente):
    """Renvoie la marge brute unitaire en FCFA."""   # docstring : documente la fonction
    return prix_vente - prix_achat


def taux_de_marge(prix_achat, prix_vente):
    """Renvoie la marge en pourcentage du prix de vente."""
    if prix_vente == 0:
        return 0.0
    return round(calculer_marge(prix_achat, prix_vente) / prix_vente * 100, 1)


print(calculer_marge(50000, 65000))      # 15000
print(taux_de_marge(50000, 65000))       # 23.1

# Paramètre avec valeur par défaut, et appel avec paramètres nommés
def prix_ttc(prix_ht, taux_tva=18):
    return round(prix_ht * (1 + taux_tva / 100))

print(prix_ttc(10000))                   # 11800 (TVA 18 % par défaut)
print(prix_ttc(10000, taux_tva=0))       # 10000 (produit exonéré)

# *args : nombre variable d'arguments ; **kwargs : arguments nommés variables
def total(*montants):
    return sum(montants)

print(total(1500, 2500, 4000))           # 8000
```

> Le taux de TVA de 18 % est utilisé ici comme exemple ; le taux réel et les exonérations sont un point **[À VALIDER]** du cahier (ECO-08).

## 3.2 Annotations de type (type hints)

**Le concept.** On peut indiquer le type attendu des paramètres et du résultat. Python ne les vérifie pas à l'exécution, mais l'éditeur (Pylance) les vérifie pendant que tu écris, et **Pydantic et FastAPI s'en servent réellement** pour valider les données.

**Pourquoi dans EM2D.** Tout le backend est annoté. C'est ce qui permet à FastAPI de générer la documentation de l'API automatiquement.

```python
def calculer_marge(prix_achat: int, prix_vente: int) -> int:
    return prix_vente - prix_achat


def chercher(catalogue: list[dict], texte: str) -> list[dict]:
    return [p for p in catalogue if texte.lower() in p["nom"].lower()]


def trouver_par_reference(reference: str) -> dict | None:   # renvoie un dict OU None
    ...
```

À retenir : `list[str]`, `dict[str, int]`, `int | None` (valeur optionnelle), `-> None` (la fonction ne renvoie rien).

## 3.3 Modules et paquets

**Le concept.** Un **module** est un fichier `.py`. Un **paquet** est un dossier de modules (avec un fichier `__init__.py`). `import` permet d'utiliser le code d'un autre fichier.

**Pourquoi dans EM2D.** Le backend est un *monolithe modulaire* (section 7.3) : un paquet par module métier.

```
backend/
└── app/
    ├── __init__.py
    ├── main.py            # point d'entrée FastAPI
    ├── catalogue/         # module boutique
    │   ├── __init__.py
    │   ├── models.py      # tables SQLAlchemy
    │   ├── schemas.py     # schémas Pydantic
    │   ├── service.py     # règles métier
    │   └── routes.py      # routes de l'API
    ├── erp/
    └── crm/
```

```python
# dans app/erp/service.py
from app.catalogue.service import trouver_produit   # importer une fonction précise
import math                                         # module de la bibliothèque standard
from datetime import date                           # idem
```

```python
# Exécuter du code seulement si le fichier est lancé directement (pas importé)
if __name__ == "__main__":
    print("Lancé directement")
```

## 3.4 Exceptions

**Le concept.** Une *exception* signale une erreur. On peut la **lever** (`raise`) et la **rattraper** (`try / except`). Sans `try`, une exception non rattrapée arrête le programme.

**Pourquoi dans EM2D.** Refuser une vente si le stock est insuffisant, renvoyer une erreur claire au client (FastAPI transforme une exception en réponse HTTP).

```python
class StockInsuffisant(Exception):
    """Levée quand on veut sortir plus d'unités qu'il n'y en a."""


def sortir_du_stock(stock: int, quantite: int) -> int:
    if quantite <= 0:
        raise ValueError("La quantité doit être positive")
    if quantite > stock:
        raise StockInsuffisant(f"Demandé {quantite}, disponible {stock}")
    return stock - quantite


try:
    nouveau = sortir_du_stock(3, 5)
except StockInsuffisant as erreur:
    print(f"Vente refusée : {erreur}")
except ValueError as erreur:
    print(f"Saisie invalide : {erreur}")
else:
    print(f"Nouveau stock : {nouveau}")    # exécuté seulement s'il n'y a pas eu d'erreur
finally:
    print("Fin de l'opération")            # exécuté dans tous les cas
```

**Exercices (niveau 3)**

1. Écris `frais_livraison(zone: str, montant: int) -> int` (règles du 1.3) et une fonction `total_commande(lignes: list[dict], zone: str) -> int` où chaque ligne est `{"prix": ..., "quantite": ...}`.
2. Écris `convertir_quantite(texte: str) -> int` qui transforme une saisie en entier positif et lève `ValueError` avec un message clair sinon. Teste-la avec `"5"`, `"abc"`, `"-2"`.

<details><summary>Correction</summary>

```python
def frais_livraison(zone: str, montant: int) -> int:
    if zone == "Dakar":
        return 0 if montant >= 100000 else 1500
    if zone == "Thiès":
        return 2500
    return 4000


def total_commande(lignes: list[dict], zone: str) -> int:
    sous_total = sum(l["prix"] * l["quantite"] for l in lignes)
    return sous_total + frais_livraison(zone, sous_total)


print(total_commande([{"prix": 65000, "quantite": 1}, {"prix": 7500, "quantite": 2}], "Dakar"))  # 80000 + 1500 = 81500


def convertir_quantite(texte: str) -> int:
    try:
        valeur = int(texte)
    except ValueError:
        raise ValueError(f"'{texte}' n'est pas un nombre entier") from None
    if valeur <= 0:
        raise ValueError("La quantité doit être supérieure à zéro")
    return valeur


for saisie in ["5", "abc", "-2"]:
    try:
        print(convertir_quantite(saisie))
    except ValueError as e:
        print(f"Erreur : {e}")
```
</details>

---

# Niveau 4 — Programmation orientée objet

## 4.1 Classes et objets

**Le concept.** Une **classe** est un modèle (un « moule ») qui regroupe des **données** (attributs) et des **comportements** (méthodes). Un **objet** est un exemplaire créé à partir de ce moule.

**Pourquoi dans EM2D.** Les entités du cahier (section 7.3 bis : Produit, Fournisseur, Commande…) deviennent des classes. SQLAlchemy et Pydantic reposent entièrement sur les classes.

```python
class Produit:
    def __init__(self, reference: str, nom: str, prix_vente: int, stock: int = 0):
        # __init__ est appelé à la création ; self désigne l'objet lui-même
        self.reference = reference
        self.nom = nom
        self.prix_vente = prix_vente
        self.stock = stock

    def est_disponible(self) -> bool:
        return self.stock > 0

    def vendre(self, quantite: int) -> None:
        if quantite > self.stock:
            raise ValueError(f"Stock insuffisant pour {self.nom}")
        self.stock -= quantite

    def __repr__(self) -> str:            # comment l'objet s'affiche avec print()
        return f"Produit({self.reference}, {self.nom}, stock={self.stock})"


ssd = Produit("INF-0001", "SSD 1 To", 65000, stock=7)
ssd.vendre(2)
print(ssd)                    # Produit(INF-0001, SSD 1 To, stock=5)
print(ssd.est_disponible())   # True
```

## 4.2 Dataclasses

**Le concept.** `@dataclass` écrit automatiquement `__init__`, `__repr__` et la comparaison `==` à ta place. Idéal pour les classes qui contiennent surtout des données.

```python
from dataclasses import dataclass, field


@dataclass
class LigneCommande:
    reference: str
    prix_unitaire: int
    quantite: int

    @property                     # se lit comme un attribut : ligne.total
    def total(self) -> int:
        return self.prix_unitaire * self.quantite


@dataclass
class Commande:
    numero: str
    lignes: list[LigneCommande] = field(default_factory=list)   # liste vide par défaut

    def ajouter(self, ligne: LigneCommande) -> None:
        self.lignes.append(ligne)

    @property
    def total(self) -> int:
        return sum(l.total for l in self.lignes)


cmd = Commande("CMD-0001")
cmd.ajouter(LigneCommande("INF-0001", 65000, 1))
cmd.ajouter(LigneCommande("INF-0002", 7500, 2))
print(cmd.total)    # 80000
```

> **Piège :** n'écris jamais `lignes: list = []` comme valeur par défaut : la même liste serait partagée par toutes les commandes. D'où `field(default_factory=list)`.

## 4.3 Héritage

**Le concept.** Une classe peut **hériter** d'une autre : elle récupère ses attributs et méthodes, et peut en ajouter ou en redéfinir.

**Pourquoi dans EM2D.** ERP-12 : les services (conseil, maintenance) sont facturables comme les produits, mais n'ont pas de stock.

```python
class ElementFacturable:
    def __init__(self, nom: str, prix: int):
        self.nom = nom
        self.prix = prix

    def libelle_facture(self) -> str:
        return f"{self.nom} — {self.prix} FCFA"


class ProduitPhysique(ElementFacturable):
    def __init__(self, nom: str, prix: int, stock: int):
        super().__init__(nom, prix)       # appelle le __init__ du parent
        self.stock = stock


class Service(ElementFacturable):
    def __init__(self, nom: str, prix: int, duree_heures: int):
        super().__init__(nom, prix)
        self.duree_heures = duree_heures

    def libelle_facture(self) -> str:     # redéfinition
        return f"{self.nom} ({self.duree_heures} h) — {self.prix} FCFA"


for element in [ProduitPhysique("Routeur", 35000, 4), Service("Audit réseau", 150000, 8)]:
    print(element.libelle_facture())      # chacun utilise sa propre version
```

## 4.4 Enum

**Le concept.** Une `Enum` définit une liste fermée de valeurs possibles.

**Pourquoi dans EM2D.** ECO-06 : le statut d'une livraison ne peut être que *préparée*, *expédiée* ou *livrée*. Une `Enum` empêche les fautes de frappe (`"expediée"`, `"Expédié"`…).

```python
from enum import StrEnum


class StatutCommande(StrEnum):
    EN_ATTENTE = "en_attente"
    PREPAREE = "preparee"
    EXPEDIEE = "expediee"
    LIVREE = "livree"
    ANNULEE = "annulee"


TRANSITIONS = {
    StatutCommande.EN_ATTENTE: {StatutCommande.PREPAREE, StatutCommande.ANNULEE},
    StatutCommande.PREPAREE: {StatutCommande.EXPEDIEE, StatutCommande.ANNULEE},
    StatutCommande.EXPEDIEE: {StatutCommande.LIVREE},
    StatutCommande.LIVREE: set(),
    StatutCommande.ANNULEE: set(),
}


def changer_statut(actuel: StatutCommande, nouveau: StatutCommande) -> StatutCommande:
    if nouveau not in TRANSITIONS[actuel]:
        raise ValueError(f"Passage interdit : {actuel} -> {nouveau}")
    return nouveau


print(changer_statut(StatutCommande.PREPAREE, StatutCommande.EXPEDIEE))   # expediee
```

**Exercices (niveau 4)**

1. Crée une dataclass `Fournisseur` (nom, telephone, delai_livraison_jours, produits: liste de références) avec une méthode `fournit(reference) -> bool`.
2. Ajoute à `Commande` (4.2) une méthode `retirer(reference)` qui supprime la ligne correspondante, et lève `ValueError` si la référence n'est pas dans la commande.

<details><summary>Correction</summary>

```python
from dataclasses import dataclass, field


@dataclass
class Fournisseur:
    nom: str
    telephone: str
    delai_livraison_jours: int
    produits: list[str] = field(default_factory=list)

    def fournit(self, reference: str) -> bool:
        return reference in self.produits


f = Fournisseur("Dakar Informatique", "+221 77 000 00 00", 5, ["INF-0001"])
print(f.fournit("INF-0001"))   # True


# Méthode à ajouter dans la classe Commande :
def retirer(self, reference: str) -> None:
    for ligne in self.lignes:
        if ligne.reference == reference:
            self.lignes.remove(ligne)
            return
    raise ValueError(f"{reference} n'est pas dans la commande {self.numero}")
```
</details>

---

# Niveau 5 — Données métier

## 5.1 Decimal : calculer avec de l'argent

**Le concept.** Les `float` sont stockés en binaire et font de petites erreurs d'arrondi. Le type `Decimal` calcule en base 10, exactement comme sur papier.

**Pourquoi dans EM2D.** Factures, TVA, marges (ERP-08, ERP-11) : un centime de différence entre la facture et la comptabilité est inacceptable. **Règle du projet : jamais de `float` pour de l'argent.** En base de données, on utilisera le type `NUMERIC`.

```python
from decimal import Decimal, ROUND_HALF_UP

print(0.1 + 0.2)                          # 0.30000000000000004  <- erreur du float
print(Decimal("0.1") + Decimal("0.2"))    # 0.3                  <- exact

prix_ht = Decimal("15250")
tva = prix_ht * Decimal("0.18")           # 2745.00
ttc = (prix_ht + tva).quantize(Decimal("1"), rounding=ROUND_HALF_UP)   # arrondi au franc
print(ttc)                                # 17995
```

> Crée toujours un `Decimal` à partir d'un **texte** (`Decimal("0.18")`) et non d'un float (`Decimal(0.18)` recopierait l'erreur binaire).

## 5.2 Dates et heures

**Le concept.** Le module `datetime` manipule dates (`date`), instants (`datetime`) et durées (`timedelta`).

**Pourquoi dans EM2D.** Date de commande, délais fournisseurs (ERP-02), relances CRM (CRM-05), filtres par période (ANA-05).

```python
from datetime import date, datetime, timedelta, timezone

aujourd_hui = date.today()
commande_passee = date(2026, 12, 1)
print((aujourd_hui - commande_passee).days)       # nombre de jours écoulés

relance = aujourd_hui + timedelta(days=7)         # relance dans 7 jours (CRM-05)
print(relance.strftime("%d/%m/%Y"))               # format français : 21/12/2026
print(date.fromisoformat("2026-12-25"))           # texte ISO -> date

# En base, on stocke les instants en UTC (le Sénégal est en UTC+0 toute l'année)
maintenant = datetime.now(timezone.utc)
```

## 5.3 Fichiers, JSON et CSV

**Le concept.** `open()` lit et écrit des fichiers. `with` garantit que le fichier est fermé. Le module `json` convertit dict ⇄ texte JSON ; `csv` lit les fichiers tableur.

**Pourquoi dans EM2D.** Piste d'amélioration 14.3 : importer les produits existants depuis un fichier Excel/CSV. ERP-09 : exports. JSON est le format de l'API.

```python
import csv
import json
from pathlib import Path

catalogue = [
    {"reference": "INF-0001", "nom": "SSD 1 To", "prix": 65000, "stock": 7},
    {"reference": "RES-0001", "nom": "Routeur", "prix": 35000, "stock": 0},
]

# JSON
Path("catalogue.json").write_text(json.dumps(catalogue, ensure_ascii=False, indent=2), encoding="utf-8")
relu = json.loads(Path("catalogue.json").read_text(encoding="utf-8"))

# CSV : écriture
with open("catalogue.csv", "w", newline="", encoding="utf-8") as fichier:
    writer = csv.DictWriter(fichier, fieldnames=["reference", "nom", "prix", "stock"])
    writer.writeheader()
    writer.writerows(catalogue)

# CSV : lecture (attention : tout est lu comme du texte)
with open("catalogue.csv", encoding="utf-8") as fichier:
    for ligne in csv.DictReader(fichier):
        print(ligne["nom"], int(ligne["stock"]))
```

**Exercices (niveau 5)**

1. Écris `prix_ttc(prix_ht: Decimal, taux: Decimal = Decimal("0.18")) -> Decimal`, arrondi au franc. Vérifie que `prix_ttc(Decimal("15250"))` donne `17995`.
2. Écris `importer_produits(chemin: str) -> tuple[list[dict], list[str]]` qui lit un CSV et renvoie les produits valides et la liste des erreurs (ligne sans nom, prix non numérique, stock négatif). C'est la base du futur module d'import.

<details><summary>Correction</summary>

```python
import csv
from decimal import Decimal, ROUND_HALF_UP, InvalidOperation


def prix_ttc(prix_ht: Decimal, taux: Decimal = Decimal("0.18")) -> Decimal:
    return (prix_ht * (1 + taux)).quantize(Decimal("1"), rounding=ROUND_HALF_UP)


assert prix_ttc(Decimal("15250")) == Decimal("17995")


def importer_produits(chemin: str) -> tuple[list[dict], list[str]]:
    produits, erreurs = [], []
    with open(chemin, encoding="utf-8") as f:
        # start=2 : la ligne 1 du fichier est l'en-tête
        for numero, ligne in enumerate(csv.DictReader(f), start=2):
            nom = (ligne.get("nom") or "").strip()
            if not nom:
                erreurs.append(f"Ligne {numero} : nom manquant")
                continue
            try:
                prix = Decimal(ligne["prix"])
                stock = int(ligne["stock"])
            except (InvalidOperation, ValueError, KeyError):
                erreurs.append(f"Ligne {numero} : prix ou stock invalide")
                continue
            if stock < 0:
                erreurs.append(f"Ligne {numero} : stock négatif")
                continue
            produits.append({"nom": nom, "prix": prix, "stock": stock})
    return produits, erreurs
```
</details>

---

# Niveau 6 — Python avancé (indispensable pour FastAPI)

## 6.1 Décorateurs

**Le concept.** Un décorateur (`@nom` au-dessus d'une fonction) est une fonction qui **enveloppe** une autre fonction pour lui ajouter un comportement, sans modifier son code.

**Pourquoi dans EM2D.** FastAPI déclare toutes ses routes avec des décorateurs (`@app.get(...)`). Et l'exigence IA-03 / sécurité 6.3 demande de journaliser les actions sensibles : un décorateur le fait proprement.

```python
import functools


def journaliser(fonction):
    @functools.wraps(fonction)               # conserve le nom et la doc d'origine
    def enveloppe(*args, **kwargs):
        print(f"[AUDIT] appel de {fonction.__name__} avec {args} {kwargs}")
        resultat = fonction(*args, **kwargs)
        print(f"[AUDIT] {fonction.__name__} a renvoyé {resultat}")
        return resultat
    return enveloppe


@journaliser
def modifier_prix(reference: str, nouveau_prix: int) -> int:
    return nouveau_prix


modifier_prix("INF-0001", 62000)
```

## 6.2 Gestionnaires de contexte (`with`)

**Le concept.** `with` exécute du code « avant » et « après » un bloc, **même en cas d'erreur**. Tu l'as vu avec `open()`.

**Pourquoi dans EM2D.** Une session de base de données SQLAlchemy s'ouvre et se ferme avec `with` ; une transaction est annulée automatiquement si une erreur survient (une commande ne doit jamais être enregistrée à moitié).

```python
from contextlib import contextmanager


@contextmanager
def transaction(nom: str):
    print(f"Début de {nom}")
    try:
        yield                       # le bloc `with` s'exécute ici
        print("COMMIT : tout est enregistré")
    except Exception:
        print("ROLLBACK : rien n'est enregistré")
        raise


with transaction("validation commande"):
    print("décrémenter le stock")
    print("créer la facture")
```

## 6.3 Générateurs (`yield`)

**Le concept.** Une fonction qui contient `yield` produit ses valeurs **une par une**, à la demande, au lieu de tout construire en mémoire.

**Pourquoi dans EM2D.** Lire un gros fichier d'import ligne par ligne ; FastAPI utilise `yield` pour fournir une session de base de données à chaque requête puis la fermer.

```python
def numeros_facture(prefixe: str, depart: int = 1):
    numero = depart
    while True:
        yield f"{prefixe}-{numero:06d}"
        numero += 1


generateur = numeros_facture("FAC-2026")
print(next(generateur))    # FAC-2026-000001
print(next(generateur))    # FAC-2026-000002
```

> En production, la numérotation continue des factures (ERP-11) sera garantie par la base de données, pas par un générateur en mémoire (qui repart à 1 au redémarrage). L'exemple sert à comprendre `yield`.

## 6.4 Programmation asynchrone (`async`/`await`)

**Le concept.** Une fonction `async def` peut se mettre en pause (`await`) pendant qu'elle attend quelque chose de lent (réseau, base de données), ce qui laisse le serveur traiter d'autres requêtes pendant ce temps.

**Pourquoi dans EM2D.** FastAPI est asynchrone : il peut servir de nombreux clients avec peu de ressources, utile quand l'hébergement est limité (section 13).

```python
import asyncio


async def verifier_paiement(numero: str) -> str:
    await asyncio.sleep(1)              # simule un appel réseau à l'opérateur de paiement
    return f"{numero} : payé"


async def main():
    # Les trois vérifications tournent en même temps : ~1 s au total, pas 3 s
    resultats = await asyncio.gather(
        verifier_paiement("CMD-1"),
        verifier_paiement("CMD-2"),
        verifier_paiement("CMD-3"),
    )
    print(resultats)


asyncio.run(main())
```

> **Règle simple pour débuter avec FastAPI :** écris tes routes avec `def` normal. FastAPI les exécute dans des fils séparés et tout fonctionne. Passe à `async def` seulement quand toute la chaîne (pilote de base, client HTTP) est asynchrone.

---

# Niveau 7 — Les outils du projet

Installe-les dans ton environnement virtuel :

```bash
pip install pydantic pytest sqlalchemy alembic fastapi "uvicorn[standard]" httpx
```

## 7.1 Pydantic : valider les données

**Le concept.** Pydantic transforme les annotations de type en **règles de validation**. Si une donnée reçue ne respecte pas le modèle, il lève une erreur détaillée.

**Pourquoi dans EM2D.** Exigence de sécurité 6.3 : « validation systématique des entrées (Pydantic) ». Tout ce qui arrive du site ou d'un formulaire passe par un schéma Pydantic.

```python
from decimal import Decimal
from pydantic import BaseModel, Field, ValidationError, field_validator


class ProduitCreation(BaseModel):
    reference: str = Field(pattern=r"^[A-Z]{3}-\d{4}$")    # ex. INF-0001
    nom: str = Field(min_length=2, max_length=200)
    prix_achat: Decimal = Field(ge=0)                      # ge = >= (greater or equal)
    prix_vente: Decimal = Field(gt=0)                      # gt = >  (greater than)
    stock: int = Field(default=0, ge=0)
    seuil_alerte: int = Field(default=5, ge=0)

    @field_validator("nom")
    @classmethod
    def nettoyer_nom(cls, valeur: str) -> str:
        return valeur.strip()


p = ProduitCreation(reference="INF-0001", nom="  SSD 1 To ", prix_achat="50000", prix_vente=65000)
print(p.nom, p.prix_vente)       # SSD 1 To 65000 : texte et nombres convertis
print(p.model_dump())            # -> dict, prêt pour JSON

try:
    ProduitCreation(reference="ssd1", nom="X", prix_achat=-1, prix_vente=0)
except ValidationError as e:
    print(e.error_count(), "erreurs")    # 4 erreurs, une par champ invalide
```

## 7.2 pytest : tester les règles métier

**Le concept.** Un test est une fonction qui vérifie qu'un code produit le bon résultat. `pytest` trouve et exécute automatiquement toutes les fonctions `test_*` des fichiers `test_*.py`.

**Pourquoi dans EM2D.** Section 6.6 : « tests automatisés sur les règles métier critiques (stock, facturation, calcul de marge) ». Critère d'acceptation 3 : les KPI doivent correspondre à un calcul manuel.

```python
# fichier : test_stock.py
import pytest


def sortir_du_stock(stock: int, quantite: int) -> int:
    if quantite > stock:
        raise ValueError("Stock insuffisant")
    return stock - quantite


def test_sortie_normale():
    assert sortir_du_stock(10, 3) == 7


def test_sortie_de_tout_le_stock():
    assert sortir_du_stock(3, 3) == 0


def test_sortie_impossible():
    with pytest.raises(ValueError):
        sortir_du_stock(2, 5)


@pytest.mark.parametrize("stock, quantite, attendu", [(10, 1, 9), (5, 5, 0), (100, 40, 60)])
def test_plusieurs_cas(stock, quantite, attendu):
    assert sortir_du_stock(stock, quantite) == attendu
```

```bash
pytest -v
```

## 7.3 SQLAlchemy : parler à PostgreSQL

**Le concept.** SQLAlchemy est un **ORM** (*Object-Relational Mapper*) : chaque classe Python correspond à une table, chaque objet à une ligne. Tu écris du Python, SQLAlchemy génère le SQL.

**Pourquoi dans EM2D.** Toutes les entités du cahier (section 7.3 bis) seront des modèles SQLAlchemy dans PostgreSQL.

```python
from decimal import Decimal
from sqlalchemy import ForeignKey, Numeric, String, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class Categorie(Base):
    __tablename__ = "categories"
    id: Mapped[int] = mapped_column(primary_key=True)
    nom: Mapped[str] = mapped_column(String(100), unique=True)
    produits: Mapped[list["Produit"]] = relationship(back_populates="categorie")


class Produit(Base):
    __tablename__ = "produits"
    id: Mapped[int] = mapped_column(primary_key=True)
    reference: Mapped[str] = mapped_column(String(20), unique=True)
    nom: Mapped[str] = mapped_column(String(200))
    prix_vente: Mapped[Decimal] = mapped_column(Numeric(12, 2))   # NUMERIC, jamais FLOAT
    stock: Mapped[int] = mapped_column(default=0)
    categorie_id: Mapped[int] = mapped_column(ForeignKey("categories.id"))
    categorie: Mapped[Categorie] = relationship(back_populates="produits")


# SQLite en mémoire pour apprendre ; en projet : postgresql+psycopg://user:mdp@db:5432/em2d
engine = create_engine("sqlite:///:memory:", echo=False)
Base.metadata.create_all(engine)     # en projet, c'est Alembic qui crée les tables

with Session(engine) as session:
    reseaux = Categorie(nom="Réseaux")
    session.add_all([
        Produit(reference="RES-0001", nom="Routeur", prix_vente=Decimal("35000"), stock=4, categorie=reseaux),
        Produit(reference="RES-0002", nom="Switch 8 ports", prix_vente=Decimal("22000"), stock=0, categorie=reseaux),
    ])
    session.commit()

    requete = select(Produit).where(Produit.stock > 0).order_by(Produit.nom)
    for produit in session.scalars(requete):
        print(produit.nom, produit.categorie.nom)     # Routeur Réseaux
```

> Pour comprendre ce que fait SQLAlchemy, mets `echo=True` : il affiche chaque requête SQL envoyée. C'est le meilleur moyen d'apprendre le SQL en parallèle.

## 7.4 Alembic : faire évoluer la base

**Le concept.** Une **migration** est un script qui modifie la structure de la base (ajouter une table, une colonne…). Alembic génère ces scripts à partir de tes modèles SQLAlchemy et les applique dans l'ordre.

**Pourquoi dans EM2D.** Section 6.6 : « migrations de base versionnées (Alembic) ». Les modules arrivent un par un : la base doit évoluer sans perdre les données existantes.

```bash
alembic init migrations                                  # une seule fois
alembic revision --autogenerate -m "ajout table produits"  # génère le script
alembic upgrade head                                     # applique les migrations
alembic downgrade -1                                     # annule la dernière
```

Toujours **relire** le script généré avant de l'appliquer : l'autogénération ne détecte pas tout (renommage de colonne, par exemple).

## 7.5 FastAPI : construire l'API

**Le concept.** FastAPI associe une **URL + méthode HTTP** à une fonction Python. Il valide les entrées avec Pydantic, convertit les sorties en JSON et génère une documentation interactive sur `/docs`.

**Pourquoi dans EM2D.** C'est le backend imposé (section 7.1). Le frontend Next.js ne contient aucune logique métier (principe 7.3-5) : il appelle cette API.

| Méthode HTTP | Sens | Exemple |
|---|---|---|
| `GET` | lire | `GET /produits` |
| `POST` | créer | `POST /produits` |
| `PUT` / `PATCH` | modifier | `PATCH /produits/INF-0001` |
| `DELETE` | supprimer | `DELETE /produits/INF-0001` |

```python
# fichier : main.py
from decimal import Decimal
from fastapi import FastAPI, HTTPException, Query, status
from pydantic import BaseModel, Field

app = FastAPI(title="EM2D Innovation API")


class ProduitCreation(BaseModel):
    reference: str = Field(pattern=r"^[A-Z]{3}-\d{4}$")
    nom: str = Field(min_length=2)
    prix_vente: Decimal = Field(gt=0)
    stock: int = Field(default=0, ge=0)


class ProduitLecture(ProduitCreation):
    disponible: bool


# Stockage en mémoire pour apprendre ; en projet : SQLAlchemy + PostgreSQL
PRODUITS: dict[str, ProduitCreation] = {}


def vers_lecture(p: ProduitCreation) -> ProduitLecture:
    return ProduitLecture(**p.model_dump(), disponible=p.stock > 0)


@app.get("/produits", response_model=list[ProduitLecture])
def lister_produits(disponible_seulement: bool = Query(default=False)):
    produits = PRODUITS.values()
    if disponible_seulement:
        produits = [p for p in produits if p.stock > 0]
    return [vers_lecture(p) for p in produits]


@app.get("/produits/{reference}", response_model=ProduitLecture)
def lire_produit(reference: str):
    if reference not in PRODUITS:
        raise HTTPException(status_code=404, detail="Produit introuvable")
    return vers_lecture(PRODUITS[reference])


@app.post("/produits", response_model=ProduitLecture, status_code=status.HTTP_201_CREATED)
def creer_produit(produit: ProduitCreation):
    if produit.reference in PRODUITS:
        raise HTTPException(status_code=409, detail="Référence déjà utilisée")
    PRODUITS[produit.reference] = produit
    return vers_lecture(produit)
```

Lancer le serveur, puis ouvrir <http://localhost:8000/docs> :

```bash
uvicorn main:app --reload
```

Tester l'API automatiquement (avec `httpx` installé) :

```python
# fichier : test_main.py
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)


def test_creer_puis_lire():
    r = client.post("/produits", json={"reference": "INF-0001", "nom": "SSD 1 To", "prix_vente": 65000, "stock": 3})
    assert r.status_code == 201
    assert client.get("/produits/INF-0001").json()["disponible"] is True


def test_reference_invalide():
    r = client.post("/produits", json={"reference": "abc", "nom": "X1", "prix_vente": 10})
    assert r.status_code == 422      # 422 = données refusées par Pydantic
```

**Exercices (niveau 7)**

1. Ajoute à l'API une route `POST /produits/{reference}/sortie` qui reçoit `{"quantite": 2, "motif": "vente"}`, refuse avec un code `400` si le stock est insuffisant, et renvoie le produit mis à jour.
2. Écris les trois tests pytest correspondants : sortie normale, stock insuffisant, produit inexistant (`404`).

<details><summary>Correction</summary>

```python
# à ajouter dans main.py
class Sortie(BaseModel):
    quantite: int = Field(gt=0)
    motif: str = Field(min_length=2)


@app.post("/produits/{reference}/sortie", response_model=ProduitLecture)
def sortir_du_stock(reference: str, sortie: Sortie):
    produit = PRODUITS.get(reference)
    if produit is None:
        raise HTTPException(status_code=404, detail="Produit introuvable")
    if sortie.quantite > produit.stock:
        raise HTTPException(status_code=400, detail=f"Stock insuffisant ({produit.stock} disponible)")
    produit.stock -= sortie.quantite
    return vers_lecture(produit)
```

```python
# à ajouter dans test_main.py
def test_sortie_normale():
    client.post("/produits", json={"reference": "RES-0001", "nom": "Routeur", "prix_vente": 35000, "stock": 5})
    r = client.post("/produits/RES-0001/sortie", json={"quantite": 2, "motif": "vente"})
    assert r.status_code == 200
    assert r.json()["stock"] == 3


def test_sortie_stock_insuffisant():
    client.post("/produits", json={"reference": "RES-0002", "nom": "Switch", "prix_vente": 22000, "stock": 1})
    r = client.post("/produits/RES-0002/sortie", json={"quantite": 5, "motif": "vente"})
    assert r.status_code == 400


def test_sortie_produit_inexistant():
    r = client.post("/produits/XXX-9999/sortie", json={"quantite": 1, "motif": "vente"})
    assert r.status_code == 404
```

Dans le vrai projet, la sortie de stock créera aussi une ligne `MouvementStock` (ERP-05 : entrée/sortie tracée, avec auteur et motif) au lieu de seulement modifier le nombre.
</details>

---

# Niveau 8 — Analyse de données

## 8.1 pandas : analyser les ventes

**Le concept.** pandas manipule des **tableaux de données** (`DataFrame`) : lignes et colonnes, comme une feuille Excel, mais pilotée par du code. On filtre, regroupe, agrège et exporte en quelques lignes.

**Pourquoi dans EM2D.** Module Analytics (ANA-01 à ANA-05) : chiffre d'affaires par catégorie, comparaison avec la période précédente, prévisions simples. Et ERP-09 : exports Excel.

```bash
pip install pandas openpyxl
```

```python
import pandas as pd

ventes = pd.DataFrame({
    "date": pd.to_datetime(["2026-11-03", "2026-11-15", "2026-11-20", "2026-12-02", "2026-12-05", "2026-12-09"]),
    "produit": ["SSD 1 To", "Routeur", "SSD 1 To", "Imprimante", "Routeur", "SSD 1 To"],
    "categorie": ["Informatique", "Réseaux", "Informatique", "Bureautique", "Réseaux", "Informatique"],
    "quantite": [2, 1, 1, 1, 3, 2],
    "prix_unitaire": [65000, 35000, 65000, 120000, 35000, 65000],
    "cout_unitaire": [50000, 26000, 50000, 95000, 26000, 50000],
})

ventes["ca"] = ventes["quantite"] * ventes["prix_unitaire"]
ventes["marge"] = ventes["quantite"] * (ventes["prix_unitaire"] - ventes["cout_unitaire"])
ventes["mois"] = ventes["date"].dt.to_period("M")

print(ventes.head())                      # 5 premières lignes
print(ventes["ca"].sum())                 # CA total

# ANA-02 : performance par catégorie
par_categorie = ventes.groupby("categorie")[["ca", "marge"]].sum().sort_values("ca", ascending=False)
par_categorie["taux_marge_%"] = (par_categorie["marge"] / par_categorie["ca"] * 100).round(1)
print(par_categorie)

# ANA-05 : comparaison avec le mois précédent
par_mois = ventes.groupby("mois")["ca"].sum()
print(par_mois.pct_change().mul(100).round(1))   # évolution en %

# ERP-09 : export Excel
par_categorie.to_excel("rapport_categories.xlsx")
```

> Dans le projet, les données viendront de PostgreSQL : `pd.read_sql(requete, engine)` charge directement le résultat d'une requête SQLAlchemy dans un DataFrame.

**Exercices (niveau 8)**

1. Trouve le produit le plus vendu en quantité.
2. Calcule le panier moyen (CA moyen par ligne de vente) de chaque mois.

<details><summary>Correction</summary>

```python
print(ventes.groupby("produit")["quantite"].sum().idxmax())   # SSD 1 To
print(ventes.groupby("mois")["ca"].mean().round(0))
```
</details>

---

# Fil rouge — Mini-projet gestion de stock

Avant d'attaquer FastAPI, construis ce programme en console, **seul**, en t'aidant des niveaux 1 à 5. Il préfigure exactement l'ERP minimal (étape 2 du planning).

**Cahier des charges du mini-projet**

1. Une dataclass `Produit` (référence, nom, catégorie, prix d'achat et de vente en `Decimal`, stock, seuil d'alerte).
2. Une dataclass `Mouvement` (date, référence, type `ENTREE`/`SORTIE`/`AJUSTEMENT` en `Enum`, quantité, motif, auteur) : **le stock n'est jamais modifié sans créer un mouvement** (ERP-05).
3. Une classe `Inventaire` avec les méthodes : `ajouter_produit`, `entree`, `sortie` (exception si stock insuffisant), `alertes()` (produits sous le seuil, ERP-10), `valeur_stock()` (au prix d'achat), `marge_potentielle()`.
4. Sauvegarde et chargement en JSON pour retrouver les données au redémarrage.
5. Un menu en console : `1. Lister  2. Entrée  3. Sortie  4. Alertes  5. Quitter`.
6. Au moins 6 tests pytest sur les règles de stock.

Quand c'est fait, tu auras manipulé : variables, conditions, boucles, listes, dicts, fonctions, exceptions, dataclasses, Enum, Decimal, dates, fichiers JSON et tests. C'est-à-dire tout ce qu'il faut pour comprendre le code du vrai backend.

---

# Pour aller plus loin

| Ressource | Pour quoi |
|---|---|
| <https://docs.python.org/fr/3/tutorial/> | Tutoriel officiel Python, en français |
| <https://fastapi.tiangolo.com/fr/tutorial/> | Tutoriel officiel FastAPI (partiellement traduit) |
| <https://docs.pydantic.dev/latest/> | Documentation Pydantic |
| <https://docs.sqlalchemy.org/en/20/tutorial/> | Tutoriel unifié SQLAlchemy 2.0 |
| <https://pandas.pydata.org/docs/user_guide/10min.html> | pandas en 10 minutes |

# Journal des notions ajoutées

| Date | Notion | Raison (fonctionnalité du projet) |
|---|---|---|
| 2026-12-14 | Création du document, niveaux 1 à 8 | Étape 0 : préparation |
| 2026-12-14 | `pydantic-settings`, `functools.lru_cache`, `typing.Annotated`, `collections.defaultdict` | Étape 0 : configuration, injection de dépendances, bus d'événements. Expliqués dans EM2D_ACADEMY.md, leçon 0 |
| 2026-12-14 | `re.findall`, `collections.Counter` (`most_common`), déballage d’une expression génératrice (`r, g, b = (... for ...)`) | Analyse de la palette de LDLC (fréquence des couleurs, contraste WCAG). Expliqués dans EM2D_ACADEMY.md, section 0.6 bis |
| 2026-12-14 | `argon2` (hachage), `jwt` (PyJWT), `datetime.now(UTC)` et `timedelta`, `unicodedata.normalize`, `re.sub`, `pathlib.Path`, `uuid.uuid4`, `ipaddress`, `typing.Protocol`, fermetures et `nonlocal`, classe générique `class Page[T]`, arguments nommés obligatoires (`*`), opérateur morse `:=`, `Decimal.quantize`, `getpass` | Étape 1 : connexion, catalogue, contact. Expliqués dans EM2D_ACADEMY.md, leçon 1 |
| 2026-12-14 | `collections.OrderedDict`, `Session.begin_nested()` (point de sauvegarde), `IntegrityError` et nouvel essai, `INSERT … ON CONFLICT … RETURNING` via `text()`, `zoneinfo.ZoneInfo`, `@computed_field`, `model_copy(update=…)`, `threading` pour tester la concurrence, machine à états avec un dictionnaire | Étape 2 : panier, commandes, fiche client unique, numérotation. Expliqués dans EM2D_ACADEMY.md, leçon 2 |
| 2026-12-15 | `divmod`, `pytest.mark.parametrize` (table de vérité), `str.maketrans` / `str.translate`, `str.encode("latin-1", "replace")`, `Session.flush()` contre `commit()`, `Session.refresh(objet, ["relation"])`, `@property` sur des réglages pydantic, `monkeypatch.setattr`, fixture `autouse`, colonnes `JSONB` et `->>` / `.astext`, `aliased()`, bibliothèque `fpdf2` | Étape 3 : paiements, factures, avoirs, PDF. Expliqués dans EM2D_ACADEMY.md, leçon 3 |
| 2026-12-15 | `threading.Thread` et `threading.Barrier` (deux requêtes simultanées), `select().with_for_update(of=...)`, `execution_options(populate_existing=True)`, arguments nommés obligatoires (`*, valider=True`), héritage d'exception pour réutiliser un contrat (`StockInsuffisant(ErreurCommande)`), `Decimal.quantize(ROUND_HALF_UP)`, `@model_validator(mode="after")` (« l'un OU l'autre »), `@computed_field`, `db.begin_nested()` (point de sauvegarde), `dict(ligne._mapping)` | Étape 4 : achats, stock, ventes au comptoir. Expliqués dans EM2D_ACADEMY.md, leçon 4 |
| 2026-12-16 | Aucune nouvelle notion Python : passe de design côté Next.js (tables de correspondance d'icônes, lien étiré, mesure du débordement avec Playwright, calcul de contraste WCAG) | Passe de design de la boutique (D-023). Expliquée dans EM2D_ACADEMY.md, intermède après la leçon 4 |
| 2026-12-16 | `colorsys.rgb_to_hls` / `hls_to_rgb` (assombrir une couleur sans changer sa teinte), regard en arrière `(?<=-)` et regard en avant négatif `(?![\w-])` dans `re`, `re.sub` avec une fonction | Palette du fondateur (D-024). Expliqués dans EM2D_ACADEMY.md, intermède 2 |
| 2026-12-17 | `pandas.read_sql` / `DataFrame`, `pd.ExcelWriter(engine="openpyxl")`, styles openpyxl (`PatternFill`, `Font`, `number_format`, `freeze_panes`, `auto_filter`), `io.BytesIO`, `FileResponse` (fichier servi par FastAPI), `UploadFile.file.read(n + 1)` (dépasser la limite d'un octet pour la détecter), `uuid.uuid4().hex` comme nom de fichier, `Path.resolve()` et comparaison du dossier parent (anti « ../ »), `generate_series` et `FILTER (WHERE …)` en SQL, `AT TIME ZONE`, `date_trunc` | Étape 5 : devis, dépenses, revenus, KPI, rapports (D-025). Expliqués dans EM2D_ACADEMY.md, leçon 5 |
| 2026-12-17 | Aucune nouvelle notion Python : passe d'icônes côté Next.js (dictionnaire typé avec `as const satisfies`, composant appelé par expression membre `<ICONES.x />`, type `LucideIcon`, `usePathname` sous `<Suspense>` avec cacheComponents, `useRef` + `scrollIntoView`) | Icônes Lucide (D-026). Expliquées dans EM2D_ACADEMY.md, intermède 3 |
| 2026-12-17 | Aucune nouvelle notion Python : mise en production (Dockerfile à étapes nommées, `exec`, Caddy et Let's Encrypt, réseaux Docker `internal`, `${VAR:?}`, chiffrement asymétrique avec age, `pg_dump` / `pg_restore`, shell POSIX : `set -eu`, `umask`, `trap` et PID 1, `sleep & wait`, `shellcheck`, GitHub Actions) | Étape 6 : mise en production (D-027). Expliquées dans EM2D_ACADEMY.md, leçon 6 |
| 2026-12-18 | `typing.Literal` comme type de paramètre FastAPI (liste fermée de valeurs, 422 sinon), dictionnaire de clauses `ORDER BY` SQLAlchemy (`ORDRES[tri]`, déballé avec `*`), expression calculée dans un tri (`prix_vente_ht * (1 + taux_tva / 100)`), départage stable par `id` | Parcours d'achat (D-028). Expliqués dans EM2D_ACADEMY.md, intermède 4 |
| 2026-12-18 | `hashlib.sha256(...).hexdigest()[:16]`, `secrets.token_hex`, Redis `SET NX EX` (créer une seule fois, avec expiration), `dict.setdefault`, `urllib.parse.urlsplit` / `parse_qs`, `str.removeprefix`, opérateur morse `:=`, `random.Random(graine)` et `choices(weights=…)` (simulation reproductible), piège de la fermeture dans une boucle (ruff B023) ; en SQL : `bool_or`, `count(*) FILTER`, `(array_agg(… ORDER BY …))[1]`, index BRIN, `generate_series` sur des jours et des heures | Audience du site (D-029). Expliqués dans EM2D_ACADEMY.md, intermède 5 |
| 2026-12-18 | Construire une condition SQLAlchemy morceau par morceau (`and_(*liste)`, `or_`, `false()`), `.op("<%")` et `.op("~")` pour des opérateurs PostgreSQL sans méthode dédiée, `.contains()` (LIKE '%…%'), `text("SET LOCAL …")`, fonction interne `def compter(r)` dans une fonction ; en SQL : extension `pg_trgm`, `word_similarity`, opérateur `<%`, index GIN `gin_trgm_ops`, fonctions `IMMUTABLE` (syntaxe `RETURN` de PostgreSQL 14+), `regexp_replace`, bornes de mot `\m` `\M`, `EXPLAIN` | Recherche tolérante (D-030). Expliqués dans EM2D_ACADEMY.md, intermède 6 |
| 2026-12-20 | `typing.NamedTuple` (un tuple dont les champs ont un nom : `r.total` ou `r[1]`, compatible avec le code qui déballait le tuple), sous-classe d'un modèle Pydantic générique (`class PageProduits(Page[ProduitResume])`), `_` pour ignorer une valeur déballée | Recherche approchée signalée au client (D-030). Expliqués dans EM2D_ACADEMY.md, intermède 6, exercice 5 |
| 2026-12-20 | Aucune nouvelle notion Python : audit des dépendances (`pip-audit`, `npm audit`), politique de sécurité du contenu (en-tête `Content-Security-Policy`, `headers()` de `next.config.ts`, nonce et prérendu partiel), règle ESLint `react/no-danger`, Route Handler de rapports de violation | Sécurité, chantier 1 : CSP (D-031). Expliqués dans EM2D_ACADEMY.md, intermède 7 |
| 2026-12-20 | `typing.NamedTuple` pour le contenu d'un jeton (rappel), `uuid.uuid4()` / `uuid.UUID(texte)`, `ipaddress.ip_address()` pour valider une adresse, `min()` sur des `datetime`, `update(...).values(...)` et `.rowcount` (SQLAlchemy), `with_for_update()` (rappel D-022), claims JWT `sid` et `jti` | Sécurité, chantier 2 : sessions révocables (D-032). Expliqués dans EM2D_ACADEMY.md, intermède 7 |
| 2026-12-20 | `@functools.cache` (lire un fichier une seule fois), `frozenset`, `unicodedata.normalize("NFKD")` pour retirer les accents, `@model_validator(mode="after")` de Pydantic, sous-classe d'exception avec attributs (`EchecConnexion`), `hashlib.sha256`, `str.removeprefix`, `monkeypatch.setattr` sur un objet global dans une fixture `autouse` | Sécurité, chantier 3 : connexion renforcée (D-033). Expliqués dans EM2D_ACADEMY.md, intermède 7 |
| 2026-12-20 | `struct.pack(">Q", …)` / `struct.unpack(">I", …)` (nombres ↔ octets, gros-boutiste), `hmac.new` et `hmac.compare_digest`, `base64.b32encode` / `b32decode`, `secrets.token_bytes` et `secrets.choice` (jamais `random` pour la sécurité), opérateurs binaires `&` et masques (`0x0F`, `0x7FFFFFFF`), `str.zfill`, `urllib.parse.quote` / `urlencode`, `io.BytesIO` (fichier en mémoire), HKDF et Fernet (bibliothèque `cryptography`), `with_for_update(of=Modele)` et `populate_existing()` (SQLAlchemy), `contextlib.nullcontext` pour remplacer une session dans un test, vecteurs de test d'une RFC | Sécurité, chantier 4 : double authentification TOTP (D-034). Expliqués dans EM2D_ACADEMY.md, intermède 7 |
| 2026-12-21 | `try` / `except` / `else` / `finally` (ordre d'exécution, `return` mis en attente, jamais de `return` dans `finally`), `with` et le protocole `__enter__` / `__exit__`, `@contextmanager` et `@asynccontextmanager` (l'exception relancée au `yield` : `generator.throw`), hiérarchie `BaseException` / `Exception`, attraper étroit (`RedisError`), `raise` seul, `raise … from e`, `raise … from None`, `logging` (`getLogger(__name__)`, niveaux, `journal.exception`, arguments `%s` paresseux, `fileConfig(disable_existing_loggers=False)`), `time.monotonic()`, `uuid4().hex[:8]`, `os.replace` et `os.fsync` (écriture atomique), événements SQLAlchemy (`@event.listens_for(Session, "after_commit")`, `after_transaction_end`), `session.info`, `Session.in_transaction()`, middleware et `add_exception_handler` de FastAPI, fixture `caplog` de pytest | Robustesse : fermeture des ressources et gestion des erreurs (D-035). Expliqués dans EM2D_ACADEMY.md, intermède 8 |
| 2026-12-26 | Aucune nouvelle notion Python : côté TypeScript et React, motif « disclosure » (`aria-expanded`, `aria-controls`, `useId`), nettoyage de `useEffect`, `<dialog>` et `showModal()`, `<details name>`, `:has()` en CSS, `display: contents`, `import "server-only"`, frontière serveur / client (une fonction d'un fichier `"use client"` n'est pas appelable côté serveur), `Promise.all`, regroupement avec une `Map` | En-tête et menu « Tous nos produits » (D-036). Expliqués dans EM2D_ACADEMY.md, intermède 9 |
| 2026-12-26 | Aucune nouvelle notion Python : côté TypeScript, `error.cause` et `new Error(message, { cause })`, codes réseau de Node.js (`ENOTFOUND`, `ECONNREFUSED`), `TimeoutError` d'`AbortSignal.timeout`, signalement par changement d'état (sans horloge), `depends_on: condition: service_healthy` | Pannes réseau lisibles (D-037). Expliqués dans EM2D_ACADEMY.md, intermède 8, §10 bis |
| 2026-12-26 | Aucune nouvelle notion Python : Bash (`set -euo pipefail`, `<<<` plutôt qu'un tube avec `grep -q`, `case`, fonctions, `$(dirname "$0")`), git (`fetch`, `@{u}`, `merge-base --is-ancestor`, `pull --ff-only`, `diff --name-only`), PowerShell (`param([switch])`, `$LASTEXITCODE`, `& commande @arguments`, BOM et Windows PowerShell 5.1), volumes Docker anonymes et `-V`, `.gitattributes` et fins de ligne | Mise à jour du poste en une commande (D-038). Expliqués dans EM2D_ACADEMY.md, intermède 10 |
| 2026-12-26 | Aucune nouvelle notion Python : empreinte de contenu (`git hash-object`, SHA-1), `git rev-parse --git-path`, comparer l'état voulu à l'état réel plutôt qu'aux seuls changements, enregistrer l'état seulement après succès | Mise à jour du poste, complément : images périmées reconstruites (D-038). Expliqués dans EM2D_ACADEMY.md, intermède 10 §6 |
| 2026-12-26 | **Nouvelles notions Python** : `typing.Literal` et `typing.get_args` (une liste fermée de valeurs, relue par le code), `set[...]` dans Pydantic avec `Field(min_length=1)` (doublons supprimés), `@field_serializer` (sortie triée : un `set` n'a pas d'ordre), `model_fields_set` (PATCH à trois états : absent, objet, `null`), `NamedTuple`, fonction **pure** testée sans base, tri par clé **tuple** (`key=lambda r: (-r.score, not r.criteres["usage"], …)`), colonne `ARRAY(Text)` et relation 1-1 `uselist=False` avec `delete-orphan` (SQLAlchemy), contrainte `CHECK` avec `<@` et `cardinality` (SQL) ; côté TypeScript : formulaire GET en plusieurs étapes, `has-checked:` (CSS `:has()`), `satisfies` sur un objet imbriqué | Page « Votre portable » et guide en 5 étapes (D-039). Expliqués dans EM2D_ACADEMY.md, intermède 11 |
| 2026-12-28 | Aucune nouvelle notion Python : `next/form` (GET sans rechargement, `scroll={false}`), `requestSubmit()` contre `submit()`, événement `change` qui remonte jusqu'au formulaire, distinguer pointeur et clavier (`useRef`), `focus:not-sr-only`, `key` pour relancer un `useEffect`, variable de module côté client, `scrollIntoView` et `prefers-reduced-motion` | « Votre portable » : questions enchaînées sans bouton Suivant (D-039, complément). Expliqués dans EM2D_ACADEMY.md, intermède 11 §6 bis |
| 2026-12-28 | Aucune nouvelle notion Python : retirer un champ d'un `NamedTuple` et d'un `Literal` en suivant les erreurs de ruff, pytest et tsc ; filtrer une liste triée par le meilleur score (compréhension de liste) ; `monkeypatch.setattr` pour baisser une constante dans un test ; méthode d'audit de sécurité d'une page publique (entrées, destinations, sorties, coût) | Guide « Votre portable » sans budget, tous les adaptés (D-040). Expliqués dans EM2D_ACADEMY.md, intermède 11 §8 |
