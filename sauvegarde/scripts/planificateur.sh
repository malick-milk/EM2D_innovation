#!/bin/sh
# Lance sauvegarder.sh puis purger.sh chaque jour à HEURE_SAUVEGARDE (heure de Dakar, qui est l'heure UTC).
# Une boucle plutôt que cron : l'environnement (mots de passe, clé) est transmis tel quel,
# et tout s'affiche dans « docker compose logs sauvegarde ».
set -eu
. commun.sh

heure="${HEURE_SAUVEGARDE:-02:30}"
# expr retire les zéros de tête (« 02 » -> 2) : avec $((…)), « 08 » serait lu en octal (erreur)
# shellcheck disable=SC2003
h=$(expr "${heure%%:*}" + 0)
# shellcheck disable=SC2003
m=$(expr "${heure##*:}" + 0)
# Processus principal du conteneur (PID 1) : un shell n'y réagit au signal d'arrêt de
# Docker que si on le lui demande. Sinon « docker stop » attend 10 s puis tue tout.
trap 'journal "Arrêt demandé"; exit 0' TERM INT

journal "Planificateur démarré : sauvegarde chaque jour à $heure (UTC = heure de Dakar)"

while true; do
    maintenant=$(date -u +%s)
    # minuit d'aujourd'hui + l'heure prévue ; si elle est passée, demain
    cible=$(( maintenant / 86400 * 86400 + h * 3600 + m * 60 ))
    [ "$cible" -le "$maintenant" ] && cible=$(( cible + 86400 ))
    journal "Prochaine sauvegarde dans $(( (cible - maintenant) / 60 )) minutes"
    # sleep en arrière-plan + wait : le trap peut interrompre l'attente immédiatement
    sleep $(( cible - maintenant )) &
    wait $!
    # Un échec ne doit pas arrêter le planificateur : on réessaiera demain (et le
    # contrôle de santé du conteneur passera au rouge au bout de 26 heures)
    sauvegarder.sh || journal "La sauvegarde a échoué : voir les lignes ci-dessus"
    # Purge après la sauvegarde (jamais avant : l'archive du jour garde l'état complet)
    purger.sh || journal "La purge a échoué : voir les lignes ci-dessus"
done
