import type { Metadata } from "next";
import { Suspense } from "react";
import { lireCategories } from "@/lib/api";
import { FormulaireProduit } from "../formulaire-produit";
import { LienRetour } from "@/components/lien-retour";

export const metadata: Metadata = { title: "Nouveau produit" };

export default function NouveauProduit() {
  return (
    <>
      <LienRetour href="/admin/produits">Produits</LienRetour>
      <h1 className="mt-2 text-2xl font-bold">Nouveau produit</h1>
      <div className="mt-6 max-w-3xl rounded-xl bg-white p-6">
        {/* Sous Suspense : pendant la build de l'image, les catégories ne sont pas lues (pas d'API) */}
        <Suspense fallback={<p className="text-ink-muted">Chargement du formulaire…</p>}>
          <Formulaire />
        </Suspense>
      </div>
    </>
  );
}

async function Formulaire() {
  return <FormulaireProduit categories={await lireCategories()} />;
}
