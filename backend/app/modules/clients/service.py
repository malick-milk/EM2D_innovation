"""Règles métier de la fiche client unique.

Déduplication (DECISIONS.md, D-018) : avant de créer une fiche, on cherche si la
personne existe déjà, d'abord par e-mail, puis par téléphone. Les deux sont
uniques en base (index), donc au plus une fiche par e-mail et une par téléphone.

Règle de sécurité : une commande SANS compte peut être RATTACHÉE à une fiche
existante, mais ne la MODIFIE jamais. Sinon, il suffirait de connaître l'e-mail
de quelqu'un pour changer son adresse. Les coordonnées de livraison sont
copiées sur la commande elle-même.
"""

from datetime import UTC, datetime

from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.modules.auth import service as auth_service
from app.modules.auth.models import Utilisateur
from app.modules.auth.schemas import UtilisateurCreation
from app.modules.clients.models import Client
from app.modules.clients.schemas import ClientLecture, Coordonnees, Inscription


def trouver(db: Session, email: str | None, telephone: str | None) -> Client | None:
    """La fiche existante de cette personne : par e-mail en priorité, sinon par téléphone."""
    if email:
        client = db.scalar(select(Client).where(func.lower(Client.email) == email.lower()))
        if client is not None:
            return client
    if telephone:
        return db.scalar(select(Client).where(Client.telephone == telephone))
    return None


def _inserer(db: Session, client: Client) -> Client | None:
    """INSERT protégé : None si une autre requête a créé la même fiche entre-temps.

    begin_nested() crée un point de sauvegarde : en cas de doublon (IntegrityError),
    on n'annule que l'INSERT, pas toute la commande en cours.
    """
    try:
        with db.begin_nested():
            db.add(client)
        return client
    except IntegrityError:
        return None


def trouver_ou_creer(db: Session, coordonnees: Coordonnees) -> Client:
    """La fiche du client qui commande sans compte (créée si elle n'existe pas)."""
    existant = trouver(db, coordonnees.email, coordonnees.telephone)
    if existant is not None:
        return existant
    maintenant = datetime.now(UTC)
    nouveau = Client(
        type_client=coordonnees.type_client,
        nom=coordonnees.nom,
        raison_sociale=coordonnees.raison_sociale,
        ninea=coordonnees.ninea,
        email=coordonnees.email.lower() if coordonnees.email else None,
        telephone=coordonnees.telephone,
        adresse=coordonnees.adresse,
        ville=coordonnees.ville,
        consentement_marketing=coordonnees.consentement_marketing,
        consentement_le=maintenant if coordonnees.consentement_marketing else None,
    )
    if _inserer(db, nouveau) is not None:
        return nouveau
    # Deux commandes simultanées avec le même e-mail : l'autre a gagné, on la reprend
    client = trouver(db, coordonnees.email, coordonnees.telephone)
    assert client is not None
    return client


def completer(db: Session, client: Client, coordonnees: Coordonnees) -> None:
    """Client CONNECTÉ : on remplit les champs encore vides de SA fiche, sans rien écraser."""
    client.adresse = client.adresse or coordonnees.adresse
    client.ville = client.ville or coordonnees.ville
    if client.telephone is None and trouver(db, None, coordonnees.telephone) is None:
        client.telephone = coordonnees.telephone


class TelephoneDejaUtilise(Exception):
    pass


def inscrire(db: Session, donnees: Inscription) -> Utilisateur:
    """Crée un compte client et le relie à sa fiche (existante ou nouvelle).

    Lève auth_service.ConflitEmail si un compte existe déjà avec cet e-mail.
    """
    if auth_service.trouver_par_email(db, donnees.email) is not None:
        raise auth_service.ConflitEmail
    client = trouver(db, donnees.email, None)
    if client is None:
        if donnees.telephone and trouver(db, None, donnees.telephone) is not None:
            # Ce numéro est déjà sur une autre fiche : on ne rattache pas un compte
            # à une fiche sur la seule foi d'un numéro de téléphone saisi.
            raise TelephoneDejaUtilise
        maintenant = datetime.now(UTC)
        client = Client(
            type_client="particulier",
            nom=donnees.nom_complet,
            email=donnees.email.lower(),
            telephone=donnees.telephone,
            consentement_marketing=donnees.consentement_marketing,
            consentement_le=maintenant if donnees.consentement_marketing else None,
        )
        db.add(client)
        db.flush()
    # Fiche déjà existante (commandes passées sans compte) : on la relie au compte.
    # « Mon compte » n'affiche que les commandes passées CONNECTÉ (D-018) : tant que
    # l'e-mail n'est pas vérifié, on ne montre pas l'historique d'avant.
    return auth_service.creer_utilisateur(
        db,
        UtilisateurCreation(
            email=donnees.email,
            nom_complet=donnees.nom_complet,
            mot_de_passe=donnees.mot_de_passe,
            role="client",
        ),
        client_id=client.id,
    )


def lecture(db: Session, clients: list[Client], nombres: dict[int, int]) -> list[ClientLecture]:
    avec_compte = auth_service.clients_avec_compte(db, [c.id for c in clients])
    return [
        ClientLecture.model_validate(client).model_copy(
            update={
                "a_un_compte": client.id in avec_compte,
                "nombre_commandes": nombres.get(client.id, 0),
            }
        )
        for client in clients
    ]


def rechercher(db: Session, texte: str | None, page: int, taille: int) -> tuple[list[Client], int]:
    requete = select(Client)
    if texte:
        motif = f"%{texte.strip().lower()}%"  # paramètre lié : pas d'injection SQL
        requete = requete.where(
            or_(
                func.lower(Client.nom).like(motif),
                func.lower(Client.raison_sociale).like(motif),
                func.lower(Client.email).like(motif),
                Client.telephone.like(motif.replace(" ", "")),
            )
        )
    total = db.scalar(select(func.count()).select_from(requete.subquery())) or 0
    clients = db.scalars(
        requete.order_by(Client.cree_le.desc(), Client.id.desc())
        .offset((page - 1) * taille)
        .limit(taille)
    )
    return list(clients), total


def trouver_par_id(db: Session, client_id: int) -> Client:
    client = db.get(Client, client_id)
    if client is None:  # impossible tant que la clé étrangère existe
        raise LookupError(f"Client {client_id} introuvable")
    return client
