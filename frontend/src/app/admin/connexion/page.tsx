import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { FormulaireConnexion } from "./formulaire-connexion";
import { LienRetour } from "@/components/lien-retour";

export const metadata: Metadata = { title: "Connexion au back-office", robots: { index: false } };

export default function PageConnexion() {
  return (
    <main className="flex flex-1 items-center justify-center bg-brun px-6 py-16">
      <div className="w-full max-w-md rounded-xl bg-white p-8">
        <Logo className="text-3xl" />
        <h1 className="mt-2 text-2xl font-bold">Back-office</h1>
        <p className="mt-1 text-ink-muted">Espace réservé à l&apos;équipe.</p>
        <div className="mt-6">
          <FormulaireConnexion />
        </div>
        <LienRetour href="/">Retour au site</LienRetour>
      </div>
    </main>
  );
}
