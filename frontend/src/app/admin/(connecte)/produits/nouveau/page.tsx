import type { Metadata } from "next";
import Link from "next/link";
import { lireCategories } from "@/lib/api";
import { FormulaireProduit } from "../formulaire-produit";

export const metadata: Metadata = { title: "Nouveau produit" };

export default async function NouveauProduit() {
  // Les catégories sont publiques et en cache : pas besoin de Suspense ici
  const categories = await lireCategories();
  return (
    <>
      <Link href="/admin/produits" className="text-sm text-orange-700 underline">
        ← Produits
      </Link>
      <h1 className="mt-2 text-2xl font-bold">Nouveau produit</h1>
      <div className="mt-6 max-w-3xl rounded-xl bg-white p-6">
        <FormulaireProduit categories={categories} />
      </div>
    </>
  );
}
