#!/bin/sh
# RESTAURATION RÉELLE (D-027) : remplace la base, les photos et les pièces par le contenu
# d'une sauvegarde. Tout ce qui a été saisi depuis cette sauvegarde est PERDU.
# Procédure complète : docs/DEPLOIEMENT.md §7. En résumé :
#
#   docker compose -f docker-compose.prod.yml stop caddy frontend backend sauvegarde
#   docker compose -f docker-compose.prod.yml run --rm -v ~/cle-em2d.txt:/cle.txt:ro \
#       restauration /sauvegardes/quotidien/em2d-AAAA-MM-JJ_HHMM.tar.age
#   docker compose -f docker-compose.prod.yml up -d
set -eu
. commun.sh

archive="${1:-}"
[ -n "$archive" ] || echec "préciser l'archive à restaurer (ex. /sauvegardes/quotidien/em2d-2027-01-15_0230.tar.age)"
travail=$(mktemp -d)
trap 'rm -rf "$travail"' EXIT

dechiffrer_et_verifier "$archive" "$travail"
journal "Contenu de la sauvegarde :"
sed 's/^/    /' "$travail/manifeste.txt" | head -n 5

# Une base encore utilisée par l'API serait restaurée à moitié : on vérifie qu'elle est libre
connexions=$(psql -X -At -d postgres -c "SELECT count(*) FROM pg_stat_activity WHERE datname = '$PGDATABASE' AND pid <> pg_backend_pid()")
[ "$connexions" -eq 0 ] || echec "$connexions connexion(s) ouverte(s) sur $PGDATABASE : arrêter d'abord backend, frontend et sauvegarde"

if [ "${CONFIRMER:-}" != "oui" ]; then
    printf 'La base %s, les photos et les pièces vont être REMPLACÉES. Taper RESTAURER pour continuer : ' "$PGDATABASE"
    read -r reponse
    [ "$reponse" = "RESTAURER" ] || echec "abandon (rien n'a été modifié)"
fi

journal "Remplacement de la base $PGDATABASE"
dropdb --force "$PGDATABASE"
createdb "$PGDATABASE"
pg_restore --no-owner --exit-on-error -d "$PGDATABASE" "$travail/base.dump" || echec "pg_restore : base vide, relancer la restauration"

journal "Remplacement des photos et des pièces"
find "$DOSSIER_DONNEES/media" "$DOSSIER_DONNEES/pieces" -mindepth 1 -delete
tar -xf "$travail/fichiers.tar" -C "$DOSSIER_DONNEES"
# L'API tourne sous l'utilisateur 1000 : elle doit pouvoir écrire dans ses dossiers
chown -R 1000:1000 "$DOSSIER_DONNEES/media" "$DOSSIER_DONNEES/pieces"

journal "RESTAURATION TERMINÉE : relancer les services (docker compose -f docker-compose.prod.yml up -d)"
