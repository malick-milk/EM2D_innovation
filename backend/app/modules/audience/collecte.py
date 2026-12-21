"""Collecte : transformer une requête de page en une ligne `visites`, sans donnée personnelle.

Tout ce qui permettrait de reconnaître une personne est jeté ici :
- l'adresse IP et le navigateur ne servent qu'à calculer l'empreinte du jour ;
- du référent, on ne garde que le domaine (google.com), jamais l'adresse complète
  (elle peut contenir une recherche, un identifiant de session…) ;
- le jeton du lien de suivi n'est jamais enregistré.
"""

import hashlib
import logging
import re
import secrets
from datetime import datetime
from urllib.parse import parse_qs, urlsplit

from redis.exceptions import RedisError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.cache import client_redis
from app.core.journalisation import avertir_au_plus_toutes
from app.core.sequences import DAKAR
from app.modules.audience.models import Visite
from app.modules.audience.schemas import MesureEntree
from app.modules.catalogue import service as catalogue
from app.modules.catalogue.models import Produit

journal = logging.getLogger(__name__)

# Robots, outils et aperçus de liens (WhatsApp, Facebook…) : pas des visiteurs.
# Les navigateurs sans JavaScript n'envoient de toute façon pas la balise.
ROBOTS = re.compile(
    r"bot|crawl|spider|slurp|facebookexternalhit|whatsapp|preview|headless|lighthouse|"
    r"curl|wget|python|httpx|axios|go-http|java/|monitor|uptime|pingdom",
    re.IGNORECASE,
)

MOTEURS = ("google.", "bing.", "duckduckgo.", "yahoo.", "ecosia.", "qwant.", "yandex.", "baidu.")
RESEAUX = (
    "facebook.com", "fb.com", "instagram.com", "t.co", "twitter.com", "x.com", "linkedin.com",
    "lnkd.in", "tiktok.com", "youtube.com", "whatsapp.com", "wa.me", "snapchat.com", "pinterest.",
)  # fmt: skip

# Le sel du jour vit dans Redis, partagé par tous les processus de l'API, et expire
# après 48 h : passé ce délai, plus personne ne peut recalculer les empreintes.
DUREE_SEL = 2 * 24 * 3600
_sels_secours: dict[str, str] = {}


def est_un_robot(agent: str) -> bool:
    return not agent or ROBOTS.search(agent) is not None


def sel_du_jour(jour: str) -> str:
    cle = f"audience:sel:{jour}"
    try:
        # SET ... NX : seul le premier processus du jour crée le sel, les autres le lisent
        client_redis.set(cle, secrets.token_hex(16), nx=True, ex=DUREE_SEL)
        sel = client_redis.get(cle)
        if sel:
            return str(sel)
    except RedisError as erreur:
        avertir_au_plus_toutes(
            60, journal, "Redis indisponible, sel d'audience de secours : %s", type(erreur).__name__
        )
    # Redis en panne : un sel propre à ce processus. Un même visiteur servi par deux
    # processus comptera double ce jour-là : un défaut de mesure, pas une panne du site.
    return _sels_secours.setdefault(jour, secrets.token_hex(16))


def empreinte(adresse_ip: str, agent: str, maintenant: datetime | None = None) -> str:
    jour = (maintenant or datetime.now(DAKAR)).astimezone(DAKAR).date().isoformat()
    brut = f"{sel_du_jour(jour)}|{adresse_ip}|{agent}"
    return hashlib.sha256(brut.encode()).hexdigest()[:16]


def appareil(largeur: int | None, agent: str) -> str:
    """La largeur d'écran d'abord (fiable) ; sinon le User-Agent (ajouts au panier)."""
    if largeur:
        return "mobile" if largeur < 640 else "tablette" if largeur < 1024 else "ordinateur"
    if re.search(r"ipad|tablet", agent, re.IGNORECASE):
        return "tablette"
    return "mobile" if re.search(r"mobi|android|iphone", agent, re.IGNORECASE) else "ordinateur"


def domaine(url: str | None) -> str | None:
    if not url:
        return None
    try:
        hote = (urlsplit(url).hostname or "").lower()
    except ValueError:
        return None
    return hote.removeprefix("www.") or None


def source(
    referent: str | None, hote: str | None, utm_source: str | None
) -> tuple[str, str | None]:
    """(source, domaine référent). Une campagne marquée (?utm_source=) prime sur tout."""
    if utm_source:
        return "campagne", utm_source[:50].lower()
    nom = domaine(referent)
    if nom is None:
        return "direct", None
    if hote and nom == hote.lower().split(":")[0].removeprefix("www."):
        return "interne", None
    if any(m in nom for m in MOTEURS):
        return "moteur", nom
    if any(nom == r or nom.endswith("." + r) or (r.endswith(".") and r in nom) for r in RESEAUX):
        return "reseau_social", nom
    return "site", nom


def type_page(chemin: str) -> str:
    if chemin == "/":
        return "accueil"
    premier = chemin.strip("/").split("/")[0]
    return {
        "boutique": "liste",
        "produits": "produit",
        "panier": "panier",
        "commande": "commande",
        "suivi": "confirmation",
        "compte": "compte",
    }.get(premier, "autre")


def _premier(parametres: dict[str, list[str]], nom: str) -> str | None:
    valeur = parametres.get(nom, [""])[0].strip()
    return valeur or None


def enregistrer(db: Session, mesure: MesureEntree, adresse_ip: str) -> Visite | None:
    """Ajoute l'événement, ou None si ce n'est pas un visiteur (robot, adresse invalide)."""
    if est_un_robot(mesure.agent) or not mesure.chemin.startswith("/"):
        return None
    morceaux = urlsplit(mesure.chemin)
    chemin = morceaux.path.rstrip("/") or "/"
    parametres = parse_qs(morceaux.query)
    genre = type_page(chemin)
    if genre == "confirmation":
        # /suivi/<jeton> : le jeton donne accès à la commande (adresse, téléphone).
        # « nouvelle=1 » distingue la page de remerciement d'une simple consultation.
        if "nouvelle" not in parametres:
            genre = "autre"
        chemin = "/suivi"

    produit_id = mesure.produit_id
    if genre == "produit" and produit_id is None:
        slug = chemin.split("/")[-1]
        produit_id = db.scalar(select(Produit.id).where(Produit.slug == slug))

    recherche = resultats = None
    if genre == "liste" and (q := _premier(parametres, "q")):
        recherche = " ".join(q.lower().split())[:100]  # « Routeur  WiFi » = « routeur wifi »
        # Compté ici plutôt que confié au navigateur : on veut savoir ce que les
        # clients cherchent SANS le trouver (produits à référencer).
        resultats = catalogue.rechercher_produits(db, texte=recherche, taille=1)[1]

    origine, referent = source(mesure.referent, mesure.hote, _premier(parametres, "utm_source"))
    if mesure.evenement != "vue":
        origine, referent = "interne", None
    campagne = _premier(parametres, "utm_campaign") if origine == "campagne" else None

    visite = Visite(
        evenement=mesure.evenement,
        visiteur=empreinte(adresse_ip, mesure.agent),
        chemin=chemin[:300],
        type_page=genre,
        produit_id=produit_id,
        categorie=(_premier(parametres, "categorie") or "")[:80] or None,
        recherche=recherche,
        resultats=resultats,
        source=origine,
        referent=referent,
        campagne=campagne[:100] if campagne else None,
        appareil=appareil(mesure.largeur, mesure.agent),
    )
    db.add(visite)
    db.commit()
    return visite
