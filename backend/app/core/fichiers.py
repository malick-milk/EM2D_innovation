"""Fichiers sur disque qui suivent le sort d'une transaction de base de données (D-035).

Le problème : une photo de produit, c'est DEUX ressources, un fichier sur le disque et
une ligne en base. PostgreSQL sait tout annuler (rollback) ; le disque, non. Sans
précaution :
- fichier écrit, puis `commit` qui échoue → fichier orphelin qui occupe le disque ;
- ancien fichier effacé, puis `commit` qui échoue → la base pointe vers un fichier
  disparu : la pièce justificative est perdue pour de bon.

La règle : la BASE fait foi, le disque la suit.
- un nouveau fichier est écrit tout de suite, mais effacé si la transaction est
  annulée : `annuler_si_rollback` ;
- un fichier à supprimer n'est effacé qu'APRÈS un commit réussi :
  `effacer_apres_commit`.

Pour cela, on écoute deux événements de la session SQLAlchemy et on garde la liste
des fichiers en attente dans `session.info`, un dictionnaire libre attaché à chaque
session :
- after_commit : la transaction est validée ;
- after_transaction_end : la transaction est terminée, QUELLE QUE SOIT la manière
  (commit, rollback, ou simple close() sans rien valider). Si les listes n'ont pas
  été vidées par un commit, c'est que rien n'a été validé : on annule côté disque.
"""

import logging
import os
import uuid
from pathlib import Path

from sqlalchemy import event
from sqlalchemy.orm import Session, SessionTransaction

journal = logging.getLogger(__name__)

_SI_ANNULE = "fichiers_a_effacer_si_annule"
_APRES_COMMIT = "fichiers_a_effacer_apres_commit"


def ecrire_atomiquement(chemin: Path, contenu: bytes) -> None:
    """Écrit le fichier en entier, ou pas du tout.

    `write_bytes` directement sur le nom final laisserait, en cas de coupure (disque
    plein, arrêt du serveur), un fichier À MOITIÉ écrit : une photo tronquée servie
    aux clients. On écrit donc dans un fichier temporaire du même dossier, puis
    `os.replace` le renomme : sur un même disque, le renommage est ATOMIQUE, on voit
    l'ancien état ou le nouveau, jamais un mélange.
    """
    chemin.parent.mkdir(parents=True, exist_ok=True)
    temporaire = chemin.with_name(f".{chemin.name}.{uuid.uuid4().hex}.tmp")
    try:
        with temporaire.open("wb") as flux:
            flux.write(contenu)
            flux.flush()
            os.fsync(flux.fileno())  # vraiment sur le disque, pas seulement en mémoire
        os.replace(temporaire, chemin)
    except BaseException:
        # BaseException : même un Ctrl+C ou un arrêt du serveur ne doit pas laisser
        # traîner le temporaire. Puis on relance : l'appelant doit savoir que c'est raté.
        temporaire.unlink(missing_ok=True)
        raise


def _transaction_ouverte(db: Session) -> None:
    """SQLAlchemy n'ouvre une transaction qu'à la première requête. Sans transaction,
    un rollback() ne déclenche aucun événement : le fichier inscrit avant toute
    requête ne serait jamais traité. On l'ouvre donc ici si besoin."""
    if not db.in_transaction():
        db.begin()


def annuler_si_rollback(db: Session, chemin: Path) -> None:
    """Le fichier, déjà écrit, sera effacé si la transaction est annulée."""
    _transaction_ouverte(db)
    db.info.setdefault(_SI_ANNULE, []).append(chemin)


def effacer_apres_commit(db: Session, chemin: Path) -> None:
    """Le fichier ne sera effacé qu'une fois la transaction validée."""
    _transaction_ouverte(db)
    db.info.setdefault(_APRES_COMMIT, []).append(chemin)


def _effacer(chemins: list[Path]) -> None:
    for chemin in chemins:
        try:
            chemin.unlink(missing_ok=True)
        except OSError:
            # Un fichier qu'on n'arrive pas à effacer (droits, disque) ne doit pas
            # transformer un commit RÉUSSI en erreur pour le visiteur : on le signale
            # au journal technique, il sera nettoyé à la main.
            journal.warning("Fichier impossible à effacer : %s", chemin, exc_info=True)


@event.listens_for(Session, "after_commit")
def _apres_commit(session: Session) -> None:
    session.info.pop(_SI_ANNULE, None)  # validés : ces fichiers restent
    _effacer(session.info.pop(_APRES_COMMIT, []))


@event.listens_for(Session, "after_transaction_end")
def _fin_de_transaction(session: Session, transaction: SessionTransaction) -> None:
    if transaction.parent is not None:
        # Fin d'un point de sauvegarde (begin_nested) : la transaction principale
        # continue, rien n'est encore décidé.
        return
    # Après un commit, _apres_commit a déjà vidé les deux listes : rien à faire.
    # Sinon (rollback, close sans commit) : on garde les anciens fichiers et on efface
    # les nouveaux, que plus aucune ligne ne référence.
    session.info.pop(_APRES_COMMIT, None)
    _effacer(session.info.pop(_SI_ANNULE, []))
