#!/bin/sh
# Purge des données à durée de conservation limitée : les mesures d'audience de plus de
# 13 mois (D-029) et les sessions de connexion terminées depuis plus de 30 jours (D-032). Lancé par planificateur.sh APRÈS la sauvegarde du jour, à la demande :
#
#   docker compose -f docker-compose.prod.yml exec sauvegarde purger.sh
#
# 13 mois : assez pour comparer un mois à celui de l'année précédente, pas davantage.
# Les sauvegardes quotidiennes et mensuelles gardent une trace plus ancienne jusqu'à leur
# propre rotation : c'est voulu (restaurer la base telle qu'elle était), et documenté.
set -eu
. commun.sh

supprimees=$(psql -X -At -v ON_ERROR_STOP=1 -c \
    "WITH s AS (DELETE FROM visites WHERE cree_le < now() - interval '13 months' RETURNING 1)
     SELECT count(*) FROM s") || echec "purge des mesures d'audience"
journal "Purge : $supprimees mesure(s) d'audience de plus de 13 mois supprimée(s)"

# Une session terminée (expirée ou révoquée) ne sert plus à rien pour se connecter.
# On la garde 30 jours pour une enquête (« d'où venait cette session réutilisée ? »),
# puis on la supprime : elle contient une adresse IP, donnée personnelle (CDP).
fermees=$(psql -X -At -v ON_ERROR_STOP=1 -c \
    "WITH s AS (DELETE FROM sessions_connexion
                WHERE coalesce(revoquee_le, expire_le) < now() - interval '30 days' RETURNING 1)
     SELECT count(*) FROM s") || echec "purge des sessions de connexion"
journal "Purge : $fermees session(s) de connexion terminée(s) depuis plus de 30 jours supprimée(s)"
