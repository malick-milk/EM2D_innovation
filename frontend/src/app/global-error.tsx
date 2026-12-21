"use client";

import "./globals.css";
import { ReferenceErreur } from "@/components/reference-erreur";
import { classesBouton } from "@/components/ui/classes";

/**
 * Dernier filet de sécurité de l'interface (D-035).
 *
 * Les error.tsx de la boutique et du back-office attrapent les erreurs de LEURS
 * pages, mais pas celles du layout racine (app/layout.tsx) qui les englobe. Sans
 * ce fichier, une erreur à ce niveau afficherait la page 500 brute de Next.js.
 *
 * global-error remplace tout le document : il doit donc fournir lui-même <html>,
 * <body> et les styles (le layout racine, et ses polices, ne sont plus là).
 * Pas d'export metadata possible dans un Client Component : <title> React suffit.
 */
export default function ErreurGlobale({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="fr" className="h-full antialiased">
      <body className="flex min-h-full flex-col items-center justify-center bg-creme px-6 font-sans text-brun">
        <title>Erreur · EM2D Innovation</title>
        <main className="max-w-[560px] text-center">
          <p className="font-bold text-orange-700">EM2D Innovation</p>
          <h1 className="mt-4 text-2xl font-bold">Le site a rencontré un problème</h1>
          <p className="mt-3 text-ink-muted">L&apos;incident est enregistré. Réessayez dans un instant.</p>
          <ReferenceErreur error={error} />
          <button type="button" onClick={retry} className={`${classesBouton("primaire")} mt-6`}>
            Réessayer
          </button>
        </main>
      </body>
    </html>
  );
}
