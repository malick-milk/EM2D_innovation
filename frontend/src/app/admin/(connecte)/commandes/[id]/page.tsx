import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BadgeStatut, FriseStatut, TableauCommande } from "@/components/commande";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErreurApi } from "@/lib/api";
import { formatDate, formatPrix } from "@/lib/format";
import { apiAdminJson, utilisateurConnecte } from "@/lib/session";
import type { CommandeAdmin } from "@/lib/types";
import { BoutonsStatut } from "./boutons-statut";

export const metadata: Metadata = { title: "Commande" };

export default function PageCommande({ params }: PageProps<"/admin/commandes/[id]">) {
  return (
    <>
      <Link href="/admin/commandes" className="text-sm font-semibold text-bleu underline underline-offset-4">
        ← Commandes
      </Link>
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Detail params={params} />
      </Suspense>
    </>
  );
}

async function Detail({ params }: Pick<PageProps<"/admin/commandes/[id]">, "params">) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  let commande: CommandeAdmin;
  try {
    commande = await apiAdminJson<CommandeAdmin>(`/api/admin/commandes/${id}`);
  } catch (erreur) {
    if (erreur instanceof ErreurApi && erreur.statut === 404) notFound();
    throw erreur;
  }
  const moi = await utilisateurConnecte();
  const peutModifier = moi.role === "gestionnaire" || moi.role === "administrateur";

  return (
    <div className="mt-4 space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="font-mono text-2xl font-bold">{commande.numero}</h1>
        <BadgeStatut statut={commande.statut} />
        <span className="text-ink-muted">
          {formatDate(commande.cree_le)} · {commande.canal === "site" ? "Site" : "Interne"}
        </span>
      </div>

      <Card>
        <CardContent className="space-y-6">
          <FriseStatut statut={commande.statut} />
          {peutModifier ? (
            <BoutonsStatut id={commande.id} suivants={commande.statuts_suivants} />
          ) : (
            <p className="text-sm text-ink-muted">Lecture seule : seul un gestionnaire change le statut.</p>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Livraison</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <p className="font-semibold">{commande.nom_livraison}</p>
            <p>
              <a href={`tel:${commande.telephone_livraison}`} className="text-bleu underline underline-offset-4">
                {commande.telephone_livraison}
              </a>
            </p>
            <p>{commande.adresse_livraison}</p>
            <p className="text-sm text-ink-muted">
              Zone : {commande.zone_livraison ?? "—"}
              {commande.delai_jours !== null && ` · ${commande.delai_jours} j`}
            </p>
            {commande.notes && <p className="mt-3 rounded-lg bg-surface p-3 text-sm whitespace-pre-line">{commande.notes}</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Fiche client</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <Link href={`/admin/clients/${commande.client_id}`} className="font-semibold text-bleu underline-offset-4 hover:underline">
              {commande.client_nom}
            </Link>
            <p>{commande.client_email ?? "Pas d'e-mail"}</p>
            <p>{commande.client_telephone ?? "Pas de téléphone"}</p>
            {commande.client_telephone !== commande.telephone_livraison && (
              <p className="text-sm text-ink-muted">Le contact de livraison diffère de la fiche client.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Articles</CardTitle>
        </CardHeader>
        <CardContent>
          <TableauCommande lignes={commande.lignes} totaux={commande} />
          {commande.marge_ht !== null && (
            <p className="mt-4 text-sm text-ink-muted">
              Marge brute HT (prix d&apos;achat au jour de la commande) : <span className="font-semibold tabular-nums">{formatPrix(commande.marge_ht)}</span>
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
