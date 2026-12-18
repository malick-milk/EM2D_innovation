"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { ajouterAuPanier } from "@/app/(boutique)/panier/actions";
import { ICONES } from "@/lib/icones";
import type { EtatFormulaire } from "@/lib/types";

type Props = {
  produitId: number;
  nom: string;
  prix: string; // déjà formaté : « 45 000 FCFA »
  /** id de l'encadré d'achat principal : la barre n'apparaît que lorsqu'il est hors de l'écran */
  cible: string;
};

/**
 * Barre d'achat collée en bas de l'écran, sur téléphone uniquement (lg:hidden).
 *
 * Sur téléphone, l'encadré prix + bouton est sous la photo à l'arrivée, puis disparaît
 * dès qu'on lit la description : le client doit le chercher pour acheter. Un
 * IntersectionObserver (API du navigateur, pas de calcul à chaque défilement) signale
 * quand l'encadré entre ou sort de l'écran ; la barre glisse depuis le bas tant qu'il
 * n'est pas visible. Jamais les deux à la fois : pas deux boutons identiques à l'écran.
 */
export function BarreAchatMobile({ produitId, nom, prix, cible }: Props) {
  const [visible, setVisible] = useState(false);
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(ajouterAuPanier, {});

  useEffect(() => {
    const element = document.getElementById(cible);
    if (!element) return;
    // threshold 0,5 : on considère l'encadré « vu » quand au moins la moitié est à
    // l'écran (le prix ET le bouton), pas quand seule sa bordure dépasse en bas.
    const observateur = new IntersectionObserver(([entree]) => setVisible(entree.intersectionRatio < 0.5), {
      threshold: [0, 0.5, 1],
    });
    observateur.observe(element);
    return () => observateur.disconnect(); // nettoyage quand on quitte la page
  }, [cible]);

  const ajoute = Boolean(etat.succes) && !enCours;
  return (
    <div
      // inert : cachée, la barre ne reçoit ni le focus clavier ni les clics
      data-barre-achat
      inert={!visible}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgb(43_30_23/0.08)] backdrop-blur transition-transform duration-200 motion-reduce:transition-none lg:hidden ${visible ? "translate-y-0" : "translate-y-full"}`}
    >
      <form action={action} className="mx-auto flex max-w-[1200px] items-center gap-3">
        <input type="hidden" name="produit_id" value={produitId} />
        <input type="hidden" name="quantite" value={1} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-ink-muted">{nom}</p>
          <p className="font-bold tabular-nums">{prix}</p>
        </div>
        {ajoute ? (
          <Link href="/panier" className="flex min-h-11 items-center gap-2 rounded-full bg-brun px-5 text-sm font-semibold text-white">
            <ICONES.ajoute aria-hidden className="size-4" />
            Voir le panier
          </Link>
        ) : (
          <button
            type="submit"
            disabled={enCours}
            className="flex min-h-11 items-center gap-2 rounded-full bg-orange-700 px-5 text-sm font-semibold text-white hover:bg-orange-800 disabled:opacity-60"
          >
            <ICONES.panierAchat aria-hidden className="size-4" />
            {enCours ? "Ajout…" : "Ajouter"}
          </button>
        )}
        <span aria-live="polite" className="sr-only">
          {etat.succes ?? etat.erreur ?? ""}
        </span>
      </form>
    </div>
  );
}
