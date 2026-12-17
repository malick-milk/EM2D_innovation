import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ErreurApi } from "@/lib/api";
import { apiAdminJson } from "@/lib/session";
import type { DevisDetail, Page, ProduitStock } from "@/lib/types";
import { FormulaireDevis } from "../../formulaire-devis";

export const metadata: Metadata = { title: "Modifier un devis" };

export default function ModifierDevis({ params }: PageProps<"/admin/devis/[id]/modifier">) {
  return (
    <Suspense fallback={<p className="text-ink-muted">Chargement…</p>}>
      <Contenu params={params} />
    </Suspense>
  );
}

async function Contenu({ params }: Pick<PageProps<"/admin/devis/[id]/modifier">, "params">) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  let devis: DevisDetail;
  try {
    devis = await apiAdminJson<DevisDetail>(`/api/admin/devis/${id}`);
  } catch (erreur) {
    if (erreur instanceof ErreurApi && erreur.statut === 404) notFound();
    throw erreur;
  }
  // Envoyé au client = engagement : on ne réécrit plus, on refait un devis
  if (devis.statut !== "brouillon") redirect(`/admin/devis/${id}`);
  const produits = await apiAdminJson<Page<ProduitStock>>("/api/admin/stock?taille=200");
  return (
    <>
      <Link href={`/admin/devis/${id}`} className="text-sm text-orange-700 underline">
        ← {devis.numero}
      </Link>
      <h1 className="mt-2 text-2xl font-bold">Modifier le devis {devis.numero}</h1>
      <FormulaireDevis produits={produits} devis={devis} />
    </>
  );
}
