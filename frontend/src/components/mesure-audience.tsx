"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";

/**
 * Balise de mesure d'audience (D-029) : signale chaque page vue de la boutique.
 *
 * Next.js change de page SANS recharger (navigation côté client) : un script lancé une
 * seule fois au chargement ne verrait que la première page. On écoute donc l'adresse
 * (usePathname + useSearchParams) et on envoie une mesure à chaque changement.
 *
 * - Aucun cookie, rien dans le stockage du navigateur : pas de bandeau de consentement.
 * - navigator.sendBeacon : envoi en arrière-plan, qui ne retarde rien et part même si
 *   le visiteur ferme l'onglet.
 * - Le référent : document.referrer pour la PREMIÈRE page (le site d'où l'on arrive :
 *   Google, Facebook…), puis la page précédente du site.
 */
// Variables du MODULE, pas de l'état React : elles survivent si le composant est
// démonté puis remonté (React le fait exprès en développement, et Suspense peut le
// faire en production). Avec useRef, la même page aurait été comptée deux fois.
let derniere: string | null = null;
let precedente: string | null = null;

export function MesureAudience() {
  const chemin = usePathname();
  const parametres = useSearchParams().toString();

  useEffect(() => {
    const adresse = parametres ? `${chemin}?${parametres}` : chemin;
    if (derniere === adresse) return; // une seule mesure par page
    derniere = adresse;
    const corps = JSON.stringify({
      chemin: adresse,
      referent: precedente ?? document.referrer,
      largeur: window.innerWidth,
    });
    precedente = window.location.href;
    const blob = new Blob([corps], { type: "application/json" });
    if (!navigator.sendBeacon?.("/mesure", blob)) {
      // Navigateur ancien ou envoi refusé : un fetch qui survit à la fermeture de la page
      fetch("/mesure", { method: "POST", body: corps, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
    }
  }, [chemin, parametres]);

  return null;
}
