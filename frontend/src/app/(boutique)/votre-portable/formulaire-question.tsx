"use client";

import Form from "next/form";
import { type ReactNode, useEffect, useRef } from "react";

/**
 * Le moment du dernier choix fait dans CET onglet. Variable de module : partagée par
 * tous les composants de ce fichier, remise à zéro à chaque chargement complet de la
 * page. Elle sert à distinguer « le client vient de répondre » (on fait défiler vers la
 * suite) de « le client ouvre un lien partagé » (on ne bouge pas la page).
 */
let dernierChoix = 0;

/**
 * Une question du guide, qui part toute seule au clic (D-039, complément).
 *
 * <Form> de next/form : un formulaire GET ordinaire, mais envoyé SANS recharger la
 * page. Next.js navigue vers /votre-portable?etat=neuf&… et le serveur renvoie la page
 * avec la question suivante, ajoutée sous les précédentes. scroll={false} : on reste
 * où l'on est, c'est <DefilementAuto> qui descend doucement vers la nouvelle question.
 *
 * Souris et doigt : le choix envoie tout de suite. Clavier : les flèches parcourent les
 * réponses SANS envoyer (sinon chaque flèche changerait de page) ; Entrée ou le bouton
 * « Valider ce choix », visible quand il reçoit le focus, envoient.
 */
export function FormulaireQuestion({ children, className }: { children: ReactNode; className?: string }) {
  const auPointeur = useRef(false);
  return (
    <Form
      action="/votre-portable"
      scroll={false}
      className={className}
      onPointerDown={() => (auPointeur.current = true)}
      onKeyDown={() => (auPointeur.current = false)}
      onChange={(evenement) => {
        if (!auPointeur.current) return;
        auPointeur.current = false;
        evenement.currentTarget.requestSubmit(); // déclenche l'envoi, comme un clic sur un bouton
      }}
      onSubmit={() => (dernierChoix = Date.now())}
    >
      {children}
      {/* Caché visuellement, sauf quand il a le focus (Tab au clavier) */}
      <button
        type="submit"
        className="sr-only mt-6 rounded-full bg-orange-700 px-6 py-2.5 font-semibold text-white focus:not-sr-only focus:inline-flex focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-700"
      >
        Valider ce choix
      </button>
    </Form>
  );
}

/**
 * Fait défiler jusqu'à la nouvelle question (ou aux résultats) quand elle apparaît
 * après un choix, et y place le focus pour les lecteurs d'écran. Sa clé change avec
 * la cible : le composant est recréé, donc l'effet se relance.
 */
export function DefilementAuto({ cible }: { cible: string }) {
  useEffect(() => {
    if (Date.now() - dernierChoix > 10_000) return; // lien partagé, retour arrière : on ne bouge rien
    const element = document.getElementById(cible);
    if (!element) return;
    const sansAnimation = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollIntoView({ behavior: sansAnimation ? "auto" : "smooth", block: "start" });
    element.querySelector<HTMLElement>("[data-titre]")?.focus({ preventScroll: true });
  }, [cible]);
  return null;
}
