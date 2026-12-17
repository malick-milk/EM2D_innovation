#!/bin/sh
# Sauvegarde complète et chiffrée : base de données + photos + pièces justificatives.
#
#   docker compose -f docker-compose.prod.yml exec sauvegarde sauvegarder.sh   (à la demande)
#
# Contenu de l'archive (avant chiffrement) :
#   base.dump       pg_dump au format « custom » (compressé, restaurable table par table)
#   fichiers.tar    les dossiers media/ et pieces/
#   manifeste.txt   version du schéma, nombre de lignes par table, nombre de fichiers
#   sommes.sha256   empreintes des fichiers ci-dessus
set -eu
. commun.sh

: "${AGE_DESTINATAIRE:?clé publique age manquante (AGE_DESTINATAIRE)}"
horodatage=$(date -u +%Y-%m-%d_%H%M)
nom="em2d-$horodatage.tar.age"
mkdir -p "$DOSSIER_SAUVEGARDES/quotidien" "$DOSSIER_SAUVEGARDES/mensuel"

travail=$(mktemp -d)
trap 'rm -rf "$travail"' EXIT

journal "Sauvegarde $nom : début"
pg_dump --format=custom --no-owner --file "$travail/base.dump" || echec "pg_dump"
tar -C "$DOSSIER_DONNEES" -cf "$travail/fichiers.tar" media pieces || echec "archive des fichiers"

{
    echo "schema $(version_schema "$PGDATABASE")"
    echo "fichiers $(tar -tf "$travail/fichiers.tar" | grep -cv '/$')"
    compter_lignes "$PGDATABASE" | sed 's/^/table /'
} > "$travail/manifeste.txt"

(cd "$travail" && sha256sum base.dump fichiers.tar manifeste.txt > sommes.sha256)

# Chiffrement avec la clé PUBLIQUE : le serveur ne peut pas relire ce qu'il a écrit.
# « .partiel » puis renommage : une archive à moitié écrite ne porte jamais le nom final.
tar -C "$travail" -cf - base.dump fichiers.tar manifeste.txt sommes.sha256 |
    age --encrypt --recipient "$AGE_DESTINATAIRE" -o "$DOSSIER_SAUVEGARDES/quotidien/$nom.partiel" ||
    echec "chiffrement"
mv "$DOSSIER_SAUVEGARDES/quotidien/$nom.partiel" "$DOSSIER_SAUVEGARDES/quotidien/$nom"
journal "Archive écrite : quotidien/$nom ($(du -h "$DOSSIER_SAUVEGARDES/quotidien/$nom" | cut -f1))"

# Le 1er du mois, on garde aussi une copie mensuelle (conservée plus longtemps)
if [ "$(date -u +%d)" = "01" ]; then
    cp "$DOSSIER_SAUVEGARDES/quotidien/$nom" "$DOSSIER_SAUVEGARDES/mensuel/$nom"
    journal "Copie mensuelle : mensuel/$nom"
fi

# Rotation : les quotidiennes au-delà de CONSERVER_JOURS, les mensuelles au-delà de CONSERVER_MOIS
find "$DOSSIER_SAUVEGARDES/quotidien" -name 'em2d-*.tar.age' -mtime +"${CONSERVER_JOURS:-14}" -print -delete |
    sed 's/^/Supprimée (trop ancienne) : /'
find "$DOSSIER_SAUVEGARDES/mensuel" -name 'em2d-*.tar.age' -mtime +"$(( ${CONSERVER_MOIS:-12} * 31 ))" -print -delete |
    sed 's/^/Supprimée (trop ancienne) : /'
find "$DOSSIER_SAUVEGARDES" -name '*.partiel' -mmin +60 -delete

# Copie hors du serveur. « copy » et non « sync » : si quelqu'un efface les archives du
# serveur, la copie distante n'est pas effacée avec. La rotation distante se règle chez
# le fournisseur (règle de cycle de vie du « bucket »).
if [ -n "${RCLONE_DESTINATION:-}" ]; then
    rclone copy "$DOSSIER_SAUVEGARDES" "$RCLONE_DESTINATION" --include 'quotidien/*.tar.age' --include 'mensuel/*.tar.age' ||
        echec "copie hors du serveur vers $RCLONE_DESTINATION (l'archive locale, elle, est bien écrite)"
    journal "Copie hors du serveur : $RCLONE_DESTINATION"
else
    journal "ATTENTION : pas de copie hors du serveur (RCLONE_DESTINATION vide). Un disque perdu = tout perdu."
fi

date -u +%s > "$DOSSIER_SAUVEGARDES/derniere-reussite"
journal "Sauvegarde $nom : terminée"
