import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FriseStatut, TableauCommande } from "@/components/commande";
import { lireSuivi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { EtapesAchat } from "@/components/etapes-achat";

// Lien personnel : jamais dans les moteurs de recherche
export const metadata: Metadata = { title: "Suivi de commande", robots: { index: false, follow: false } };

export default function PageSuivi({ params, searchParams }: PageProps<"/suivi/[jeton]">) {
  return (
    <div className="mx-auto w-full max-w-[800px] px-6 py-10">
      <Suspense fallback={<p className="text-ink-muted">Chargement de votre commande…</p>}>
        <Suivi params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Suivi({ params, searchParams }: Pick<PageProps<"/suivi/[jeton]">, "params" | "searchParams">) {
  const [{ jeton }, { nouvelle }] = await Promise.all([params, searchParams]);
  const commande = await lireSuivi(jeton);
  if (!commande) notFound();

  return (
    <div className="space-y-6">
      {nouvelle && <EtapesAchat actuelle={3} />}
      {nouvelle && (
        <div className="rounded-xl bg-success/10 p-6" role="status">
          <h1 className="text-2xl font-bold text-success">Merci, votre commande est enregistrée !</h1>
          <p className="mt-2">
            Nous vous appelons très vite pour la confirmer et convenir du paiement. Gardez cette page : son adresse
            vous permet de suivre votre commande.
          </p>
        </div>
      )}
      <div className="rounded-xl bg-white p-6">
        <p className="text-sm text-ink-muted">Commande du {formatDate(commande.cree_le)}</p>
        {nouvelle ? (
          <p className="text-2xl font-bold">{commande.numero}</p>
        ) : (
          <h1 className="text-2xl font-bold">Commande {commande.numero}</h1>
        )}
        <div className="mt-6">
          <FriseStatut statut={commande.statut} />
        </div>
        {commande.zone_livraison && (
          <p className="mt-6 text-sm text-ink-muted">
            Livraison : {commande.zone_livraison}
            {commande.delai_jours !== null && <> · environ {commande.delai_jours <= 1 ? "24 h" : `${commande.delai_jours} jours`} après confirmation</>}
          </p>
        )}
      </div>
      <div className="rounded-xl bg-white p-6">
        <h2 className="mb-3 text-lg font-semibold">Détail</h2>
        <TableauCommande lignes={commande.lignes} totaux={commande} />
      </div>
      <p className="text-sm text-ink-muted">
        Une question ?{" "}
        <Link href="/contact?sujet=commande" className="font-semibold text-orange-700 underline underline-offset-4">
          Contactez-nous
        </Link>{" "}
        en indiquant le numéro {commande.numero}.
      </p>
    </div>
  );
}
