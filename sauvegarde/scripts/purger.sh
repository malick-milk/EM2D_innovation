#!/bin/sh
# Purge des données à durée de conservation limitée (D-029) : les mesures d'audience de
# plus de 13 mois. Lancé par planificateur.sh APRÈS la sauvegarde du jour, à la demande :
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
