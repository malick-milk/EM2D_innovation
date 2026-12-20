import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { LienRetour } from "@/components/lien-retour";
import { FormulaireCode } from "./formulaire-code";

export const metadata: Metadata = { title: "Code de vérification", robots: { index: false } };

export default function PageCode() {
  return (
    <main className="flex flex-1 items-center justify-center bg-brun px-6 py-16">
      <div className="w-full max-w-md rounded-xl bg-white p-8">
        <Logo className="text-3xl" />
        <h1 className="mt-2 text-2xl font-bold">Code de vérification</h1>
        <p className="mt-1 text-ink-muted">
          Ouvrez votre application d&apos;authentification et saisissez le code à 6 chiffres affiché pour EM2D
          Innovation.
        </p>
        <div className="mt-6">
          <FormulaireCode />
        </div>
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-semibold text-orange-700">Téléphone perdu ?</summary>
          <p className="mt-2 text-ink-muted">
            Saisissez l&apos;un de vos <strong>codes de secours</strong> (format ABCDE-FGHJK) dans le même champ. Chaque
            code ne sert qu&apos;une fois. Sans code de secours, demandez à un administrateur de réinitialiser votre
            double authentification.
          </p>
        </details>
        <LienRetour href="/admin/connexion">Recommencer la connexion</LienRetour>
      </div>
    </main>
  );
}
