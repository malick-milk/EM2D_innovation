#!/bin/sh
# Contrôle de santé du conteneur : réussit si la dernière sauvegarde a moins de 26 heures.
fichier=/sauvegardes/derniere-reussite
[ -f "$fichier" ] || exit 1
[ $(( $(date -u +%s) - $(cat "$fichier") )) -lt $(( 26 * 3600 )) ]
