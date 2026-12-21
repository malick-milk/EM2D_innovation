"use client";

import { classesBouton } from "@/components/ui/classes";
import { ReferenceErreur } from "@/components/reference-erreur";

// Affiché si une page de la boutique plante (API arrêtée par exemple).
// Doit être un Client Component : il reçoit la fonction « retry » pour réessayer.
// retry() redemande la page au serveur (reset() se contenterait de réafficher le
// même rendu, donc la même erreur, quand c'est l'API qui ne répondait pas).
export default function Erreur({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="mx-auto max-w-[720px] px-6 py-20 text-center">
      <h1 className="text-2xl font-bold">Le catalogue est momentanément indisponible</h1>
      <p className="mt-3 text-ink-muted">Nous faisons le nécessaire. Réessayez dans quelques instants.</p>
      <ReferenceErreur error={error} />
      <button type="button" onClick={retry} className={`${classesBouton("primaire")} mt-6`}>
        Réessayer
      </button>
    </div>
  );
}
