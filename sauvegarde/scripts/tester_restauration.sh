#!/bin/sh
# TEST de restauration (D-027) : prouve qu'une sauvegarde se relit vraiment, SANS toucher
# à la base de production. À lancer au moins une fois par trimestre (cahier 6.2) :
#
#   docker compose -f docker-compose.prod.yml run --rm -v ~/cle-em2d.txt:/cle.txt:ro \
#       sauvegarde tester_restauration.sh [archive]
#
# Sans argument : la sauvegarde quotidienne la plus récente.
# Étapes : déchiffrer, vérifier les empreintes, restaurer dans une base TEMPORAIRE,
# comparer avec le manifeste (version du schéma, lignes par table, nombre de fichiers),
# puis supprimer la base temporaire.
set -eu
. commun.sh

archive="${1:-$(derniere_archive)}"
[ -n "$archive" ] || echec "aucune sauvegarde dans $DOSSIER_SAUVEGARDES/quotidien"
base_test="em2d_test_restauration"
travail=$(mktemp -d)
nettoyer() {
    rm -rf "$travail"
    dropdb --if-exists "$base_test" 2>/dev/null || true
}
trap nettoyer EXIT

journal "Test de restauration de $(basename "$archive")"
dechiffrer_et_verifier "$archive" "$travail"

dropdb --if-exists "$base_test"
createdb "$base_test"
pg_restore --no-owner --exit-on-error -d "$base_test" "$travail/base.dump" || echec "pg_restore"
journal "Base restaurée dans $base_test"

erreurs=0
attendu=$(sed -n 's/^schema //p' "$travail/manifeste.txt")
obtenu=$(version_schema "$base_test")
if [ "$attendu" = "$obtenu" ]; then journal "Schéma : $obtenu (identique)"; else journal "Schéma : attendu $attendu, obtenu $obtenu"; erreurs=$((erreurs + 1)); fi

sed -n 's/^table //p' "$travail/manifeste.txt" > "$travail/attendu.txt"
compter_lignes "$base_test" > "$travail/obtenu.txt"
if diff -u "$travail/attendu.txt" "$travail/obtenu.txt"; then
    journal "Tables : $(wc -l < "$travail/obtenu.txt") tables, $(awk '{s += $2} END {print s}' "$travail/obtenu.txt") lignes (identiques)"
else
    journal "Tables : différences ci-dessus"
    erreurs=$((erreurs + 1))
fi

attendu=$(sed -n 's/^fichiers //p' "$travail/manifeste.txt")
mkdir "$travail/fichiers"
tar -xf "$travail/fichiers.tar" -C "$travail/fichiers" || echec "extraction des fichiers"
obtenu=$(find "$travail/fichiers" -type f | wc -l)
if [ "$attendu" -eq "$obtenu" ]; then journal "Fichiers : $obtenu (identiques)"; else journal "Fichiers : attendu $attendu, obtenu $obtenu"; erreurs=$((erreurs + 1)); fi

[ "$erreurs" -eq 0 ] || echec "$erreurs vérification(s) en échec"
date -u +%s > "$DOSSIER_SAUVEGARDES/dernier-test-reussi"
journal "RESTAURATION TESTÉE AVEC SUCCÈS : $(basename "$archive")"
