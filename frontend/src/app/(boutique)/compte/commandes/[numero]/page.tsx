import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FriseStatut, TableauCommande } from "@/components/commande";
import { ErreurApi } from "@/lib/api";
import { formatDate, formatJour, formatPrix, LIBELLES_PAIEMENT } from "@/lib/format";
import { apiCompteJson } from "@/lib/session";
import type { CommandeDetail, Facture } from "@/lib/types";

export const metadata: Metadata = { title: "Ma commande", robots: { index: false } };

export default function PageMaCommande({ params }: PageProps<"/compte/commandes/[numero]">) {
  return (
    <div className="mx-auto w-full max-w-[800px] px-6 py-10">
      <Link href="/compte" className="text-sm font-semibold text-orange-700 underline underline-offset-4">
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
  const chemin = `/api/compte/commandes/${encodeURIComponent(numero)}`;
  let commande: CommandeDetail;
  let documents: Facture[];
  try {
    [commande, documents] = await Promise.all([
      apiCompteJson<CommandeDetail>(chemin),
      apiCompteJson<Facture[]>(`${chemin}/documents`),
    ]);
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
      <div className="rounded-xl bg-white p-6">
        <h2 className="font-semibold">Paiement et facture</h2>
        <p className="mt-2">
          {LIBELLES_PAIEMENT[commande.statut_paiement]}
          {Number(commande.reste_a_payer) > 0 && commande.statut !== "annulee" && (
            <> · reste à payer : <span className="font-semibold tabular-nums">{formatPrix(commande.reste_a_payer)}</span></>
          )}
        </p>
        {documents.length > 0 ? (
          <ul className="mt-3 space-y-1">
            {documents.map((d) => (
              <li key={d.id}>
                <a
                  href={`/compte/commandes/${encodeURIComponent(commande.numero)}/documents/${d.id}`}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex min-h-11 items-center font-semibold text-orange-700 underline underline-offset-4"
                >
                  {d.type_facture === "avoir" ? "Avoir" : "Facture"} {d.numero} du {formatJour(d.date_emission)} (PDF)
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-ink-muted">
            {commande.statut === "annulee"
              ? "Commande annulée : aucune facture."
              : "Votre facture sera disponible ici après la livraison."}
          </p>
        )}
      </div>
    </div>
  );
}
