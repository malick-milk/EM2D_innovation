"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { ICONES } from "@/lib/icones";

/**
 * Erreur dans une page du back-office : le plus souvent un 403 (rôle sans droit
 * sur ces données). En production, Next.js masque le message d'origine : on
 * reste donc générique et on propose de réessayer.
 */
export default function ErreurAdmin({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="max-w-xl rounded-xl bg-white p-6">
      <h1 className="text-xl font-bold">Cette page n&apos;a pas pu s&apos;afficher</h1>
      <p className="mt-2 text-ink-muted">
        Votre rôle ne donne peut-être pas accès à ces informations (les finances sont réservées à la comptabilité), ou le serveur
        n&apos;a pas répondu.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className={buttonVariants()}>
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
