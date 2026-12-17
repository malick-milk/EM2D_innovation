import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { parametre } from "@/lib/format";
import { apiAdminJson } from "@/lib/session";
import type { Client, Page, ProduitStock } from "@/lib/types";
import { FormulaireDevis } from "../formulaire-devis";

export const metadata: Metadata = { title: "Nouveau devis" };

export default function NouveauDevis({ searchParams }: PageProps<"/admin/devis/nouveau">) {
  return (
    <>
      <Link href="/admin/devis" className="text-sm text-orange-700 underline">
        ← Devis
      </Link>
      <h1 className="mt-2 text-2xl font-bold">Nouveau devis</h1>
      <p className="mt-1 text-ink-muted">
        Prix du catalogue par défaut ; un prix négocié ou une remise se saisissent ligne par ligne. Le devis ne réserve pas de stock.
      </p>
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Contenu searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenu({ searchParams }: Pick<PageProps<"/admin/devis/nouveau">, "searchParams">) {
  const idClient = parametre((await searchParams).client) ?? "";
  const [produits, client] = await Promise.all([
    apiAdminJson<Page<ProduitStock>>("/api/admin/stock?taille=200"),
    // Venu de la fiche client (« Faire un devis ») : le client est déjà choisi
    /^\d+$/.test(idClient) ? apiAdminJson<Client>(`/api/admin/clients/${idClient}`).catch(() => undefined) : undefined,
  ]);
  return <FormulaireDevis produits={produits} client={client && { id: client.id, nom: client.raison_sociale ?? client.nom }} />;
}
