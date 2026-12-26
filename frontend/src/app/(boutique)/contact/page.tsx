import type { Metadata } from "next";
import { Suspense } from "react";
import { parametre } from "@/lib/format";
import { FormulaireContact } from "./formulaire-contact";
import { sujetValide } from "./sujets";

export const metadata: Metadata = {
  title: "Contact",
  description: "Une question sur un produit, un devis pour votre entreprise ? Écrivez-nous.",
};

export default function PageContact({ searchParams }: PageProps<"/contact">) {
  return (
    <div className="mx-auto w-full max-w-[720px] px-6 py-12">
      <h1 className="text-3xl font-bold">Nous contacter</h1>
      <p className="mt-3 text-ink-muted">Une question sur un produit, un besoin pour votre entreprise ? Nous vous répondons rapidement.</p>
      <div className="mt-8 rounded-xl bg-white p-6 sm:p-8">
        <Suspense fallback={null}>
          <FormulaireAvecProduit searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function FormulaireAvecProduit({ searchParams }: { searchParams: PageProps<"/contact">["searchParams"] }) {
  const params = await searchParams;
  // « Devis entreprise » (menu, pied de page, page Services) arrive avec ?sujet=entreprise
  return <FormulaireContact produit={parametre(params.produit)} sujet={sujetValide(parametre(params.sujet))} />;
}
