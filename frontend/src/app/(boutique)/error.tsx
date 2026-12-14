"use client";

import { classesBouton } from "@/components/ui/classes";

// Affiché si une page de la boutique plante (API arrêtée par exemple).
// Doit être un Client Component : il reçoit la fonction « reset » pour réessayer.
export default function Erreur({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-[720px] px-6 py-20 text-center">
      <h1 className="text-2xl font-bold">Le catalogue est momentanément indisponible</h1>
      <p className="mt-3 text-ink-muted">Nous faisons le nécessaire. Réessayez dans quelques instants.</p>
      <button type="button" onClick={reset} className={`${classesBouton("primaire")} mt-6`}>
        Réessayer
      </button>
    </div>
  );
}
