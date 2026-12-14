import type { Metadata } from "next";
import Link from "next/link";
import { FormulaireConnexion } from "./formulaire-connexion";

export const metadata: Metadata = { title: "Connexion au back-office", robots: { index: false } };

export default function PageConnexion() {
  return (
    <main className="flex flex-1 items-center justify-center bg-navy px-6 py-16">
      <div className="w-full max-w-md rounded-xl bg-white p-8">
        <p className="text-xl font-bold">
          EM2D <span className="text-bleu">Innovation</span>
        </p>
        <h1 className="mt-2 text-2xl font-bold">Back-office</h1>
        <p className="mt-1 text-ink-muted">Espace réservé à l&apos;équipe.</p>
        <div className="mt-6">
          <FormulaireConnexion />
        </div>
        <Link href="/" className="mt-6 inline-block text-sm text-bleu underline">
          ← Retour au site
        </Link>
      </div>
    </main>
  );
}
