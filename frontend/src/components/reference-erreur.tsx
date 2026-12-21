"use client";

/**
 * Référence d'une erreur serveur, à communiquer au support (D-035).
 *
 * En production, Next.js ne transmet JAMAIS au navigateur le message d'une erreur
 * levée côté serveur (il pourrait contenir une requête SQL, un chemin, un secret).
 * Il envoie à la place un « digest » : une empreinte de l'erreur, que l'on retrouve
 * dans les journaux du serveur Next.js (`docker compose logs frontend | grep <digest>`).
 * C'est le même principe que la référence d'incident de l'API FastAPI.
 *
 * « error » est typé unknown : une valeur levée côté client peut être n'importe quoi
 * (une chaîne, un nombre…). On vérifie donc avant de lire .digest.
 */
export function referenceErreur(error: unknown): string | null {
  if (error instanceof Error && "digest" in error && typeof error.digest === "string") return error.digest;
  return null;
}

export function ReferenceErreur({ error }: { error: unknown }) {
  const reference = referenceErreur(error);
  if (!reference) return null;
  return (
    <p className="mt-3 text-sm text-ink-muted">
      Référence à communiquer au support : <code className="font-mono select-all">{reference}</code>
    </p>
  );
}
