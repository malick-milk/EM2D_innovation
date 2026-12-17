#!/bin/sh
# Fonctions partagées par les scripts de sauvegarde (chargées avec « . commun.sh »).

umask 077   # archives et dossiers lisibles par root seul (l'image laisse sinon tout le monde écrire)
DOSSIER_SAUVEGARDES=/sauvegardes
# shellcheck disable=SC2034  # utilisé par les scripts qui chargent ce fichier
DOSSIER_DONNEES=/donnees

journal() {
    # Une ligne horodatée dans les journaux du conteneur (docker compose logs sauvegarde)
    echo "$(date -u '+%Y-%m-%d %H:%M:%S') $*"
}

echec() {
    journal "ÉCHEC : $*" >&2
    exit 1
}

# Nombre de lignes de chaque table : sert de « témoin » pour vérifier une restauration.
compter_lignes() {
    base="$1"
    psql -X -At -d "$base" -c "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY 1" |
        while read -r table; do
            echo "$table $(psql -X -At -d "$base" -c "SELECT count(*) FROM \"$table\"")"
        done
}

version_schema() {
    psql -X -At -d "$1" -c "SELECT version_num FROM alembic_version"
}

# Déchiffre une archive dans un dossier et vérifie les sommes de contrôle.
# $1 = archive .tar.age, $2 = dossier de travail. La clé privée est lue dans AGE_IDENTITE.
dechiffrer_et_verifier() {
    archive="$1"
    travail="$2"
    identite="${AGE_IDENTITE:-/cle.txt}"
    [ -f "$archive" ] || echec "archive introuvable : $archive"
    [ -f "$identite" ] || echec "clé privée introuvable : $identite (monter le fichier avec -v …:/cle.txt:ro)"
    age --decrypt --identity "$identite" "$archive" | tar -x -C "$travail" ||
        echec "déchiffrement impossible (mauvaise clé, ou archive abîmée)"
    (cd "$travail" && sha256sum -c -s sommes.sha256) || echec "sommes de contrôle différentes : archive abîmée"
    journal "Archive déchiffrée, sommes de contrôle correctes"
}

derniere_archive() {
    # Les noms contiennent la date (em2d-AAAA-MM-JJ_HHMM) : l'ordre alphabétique est l'ordre chronologique
    find "$DOSSIER_SAUVEGARDES/quotidien" -name 'em2d-*.tar.age' 2>/dev/null | sort | tail -n 1
}
