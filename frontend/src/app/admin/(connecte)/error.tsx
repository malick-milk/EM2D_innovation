"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { ReferenceErreur } from "@/components/reference-erreur";
import { ICONES } from "@/lib/icones";

/**
 * Erreur dans une page du back-office : le plus souvent un 403 (rôle sans droit
 * sur ces données). En production, Next.js masque le message d'origine : on
 * reste donc générique, on affiche la référence (digest) qui permet de retrouver
 * l'erreur dans les journaux, et on propose de réessayer : retry() redemande la
 * page au serveur (D-035).
 */
export default function ErreurAdmin({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <section className="max-w-xl rounded-xl bg-white p-6">
      <h1 className="text-xl font-bold">Cette page n&apos;a pas pu s&apos;afficher</h1>
      <p className="mt-2 text-ink-muted">
        Votre rôle ne donne peut-être pas accès à ces informations (les finances sont réservées à la comptabilité), ou le serveur
        n&apos;a pas répondu.
      </p>
      <ReferenceErreur error={error} />
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" onClick={retry} className={buttonVariants()}>
          <ICONES.annuler data-icon="inline-start" aria-hidden />
          Réessayer
        </button>
        <Link href="/admin" className={buttonVariants({ variant: "outline" })}>
          Tableau de bord
        </Link>
      </div>
    </section>
  );
}
