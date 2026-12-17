import type { Metadata } from "next";
import Link from "next/link";
import { FormulaireInscription } from "../connexion/formulaires";

export const metadata: Metadata = { title: "Créer un compte" };

export default function PageInscription() {
  return (
    <div className="mx-auto w-full max-w-md px-6 py-12">
      <h1 className="text-3xl font-bold">Créer un compte</h1>
      <p className="mt-2 text-ink-muted">Facultatif : vous pouvez aussi commander sans compte.</p>
      <div className="mt-8 rounded-xl bg-white p-6">
        <FormulaireInscription />
      </div>
      <p className="mt-6 text-center">
        Déjà un compte ?{" "}
        <Link href="/connexion" className="font-semibold text-orange-700 underline underline-offset-4">
          Se connecter
        </Link>
      </p>
    </div>
  );
}
