import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FriseStatut, TableauCommande } from "@/components/commande";
import { ErreurApi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { apiCompteJson } from "@/lib/session";
import type { CommandeDetail } from "@/lib/types";

export const metadata: Metadata = { title: "Ma commande", robots: { index: false } };

export default function PageMaCommande({ params }: PageProps<"/compte/commandes/[numero]">) {
  return (
    <div className="mx-auto w-full max-w-[800px] px-6 py-10">
      <Link href="/compte" className="text-sm font-semibold text-bleu underline underline-offset-4">
        ← Mes commandes
      </Link>
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Detail params={params} />
      </Suspense>
    </div>
  );
}

async function Detail({ params }: Pick<PageProps<"/compte/commandes/[numero]">, "params">) {
  const { numero } = await params;
  let commande: CommandeDetail;
  try {
    commande = await apiCompteJson<CommandeDetail>(`/api/compte/commandes/${encodeURIComponent(numero)}`);
  } catch (erreur) {
    if (erreur instanceof ErreurApi && erreur.statut === 404) notFound();
    throw erreur;
  }
  return (
    <div className="mt-6 space-y-6">
      <div className="rounded-xl bg-white p-6">
        <p className="text-sm text-ink-muted">Commande du {formatDate(commande.cree_le)}</p>
        <h1 className="text-2xl font-bold">Commande {commande.numero}</h1>
        <div className="mt-6">
          <FriseStatut statut={commande.statut} />
        </div>
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="rounded-xl bg-white p-6">
          <h2 className="font-semibold">Livraison</h2>
          <p className="mt-2">{commande.nom_livraison}</p>
          <p>{commande.adresse_livraison}</p>
          <p>{commande.telephone_livraison}</p>
          {commande.zone_livraison && <p className="mt-2 text-sm text-ink-muted">Zone : {commande.zone_livraison}</p>}
        </div>
        <div className="rounded-xl bg-white p-6">
          <h2 className="mb-3 font-semibold">Détail</h2>
          <TableauCommande lignes={commande.lignes} totaux={commande} />
        </div>
      </div>
    </div>
  );
}
