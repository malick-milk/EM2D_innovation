import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BadgeStatut, FriseStatut, TableauCommande } from "@/components/commande";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErreurApi } from "@/lib/api";
import { formatDate, formatJour, formatPrix, LIBELLES_PAIEMENT } from "@/lib/format";
import { apiAdminJson, utilisateurConnecte } from "@/lib/session";
import type { CommandeAdmin, Facture } from "@/lib/types";
import { BoutonsStatut } from "./boutons-statut";
import { FormulaireAvoir } from "./documents";
import { FormulairePaiement, ListePaiements } from "./paiements";

export const metadata: Metadata = { title: "Commande" };

export default function PageCommande({ params }: PageProps<"/admin/commandes/[id]">) {
  return (
    <>
      <Link href="/admin/commandes" className="text-sm font-semibold text-orange-700 underline underline-offset-4">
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
  let documents: Facture[];
  try {
    // Deux appels indépendants : lancés en même temps, pas l'un après l'autre
    [commande, documents] = await Promise.all([
      apiAdminJson<CommandeAdmin>(`/api/admin/commandes/${id}`),
      apiAdminJson<Facture[]>(`/api/admin/commandes/${id}/documents`),
    ]);
  } catch (erreur) {
    if (erreur instanceof ErreurApi && erreur.statut === 404) notFound();
    throw erreur;
  }
  const moi = await utilisateurConnecte();
  const peutModifier = moi.role === "gestionnaire" || moi.role === "administrateur";
  const estComptable = moi.role === "comptable" || moi.role === "administrateur";
  const peutEncaisser = peutModifier || estComptable;
  const resteAPayer = Number(commande.reste_a_payer) > 0;
  const facture = documents.find((d) => d.type_facture === "facture");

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
              <a href={`tel:${commande.telephone_livraison}`} className="text-orange-700 underline underline-offset-4">
                {commande.telephone_livraison}
              </a>
            </p>
            <p>{commande.adresse_livraison}</p>
            <p className="text-sm text-ink-muted">
              Zone : {commande.zone_livraison ?? "—"}
              {commande.delai_jours !== null && ` · ${commande.delai_jours} j`}
            </p>
            {commande.notes && <p className="mt-3 rounded-lg bg-creme p-3 text-sm whitespace-pre-line">{commande.notes}</p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Fiche client</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <Link href={`/admin/clients/${commande.client_id}`} className="font-semibold text-orange-700 underline-offset-4 hover:underline">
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

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Paiement · {LIBELLES_PAIEMENT[commande.statut_paiement]}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <dl className="grid grid-cols-2 gap-2 tabular-nums">
              <dt className="text-ink-muted">Reçu</dt>
              <dd className="text-right font-semibold">{formatPrix(commande.montant_paye)}</dd>
              <dt className="text-ink-muted">Reste à payer</dt>
              <dd className="text-right font-semibold">{formatPrix(commande.reste_a_payer)}</dd>
            </dl>
            <ListePaiements paiements={commande.paiements} peutRembourser={estComptable} />
            {peutEncaisser && resteAPayer && commande.statut !== "annulee" && (
              <details className="rounded-lg border border-border p-4">
                <summary className="min-h-11 cursor-pointer content-center font-semibold">Enregistrer un paiement reçu</summary>
                <div className="mt-4">
                  {/* key : quand le reste change (paiement enregistré), React recrée le formulaire
                      et le montant proposé suit. Un defaultValue n'est lu qu'au premier affichage. */}
                  <FormulairePaiement key={commande.reste_a_payer} commandeId={commande.id} reste={commande.reste_a_payer} />
                </div>
              </details>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Facture</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {documents.length === 0 ? (
              <p className="text-ink-muted">
                {commande.statut === "livree"
                  ? "Facture en attente : NINEA et RCCM à configurer (voir Factures)."
                  : "La facture est émise automatiquement à la livraison (D-015)."}
              </p>
            ) : (
              <ul className="space-y-2">
                {documents.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <span className="font-semibold">{d.type_facture === "avoir" ? "Avoir" : "Facture"}</span>{" "}
                      <span className="font-mono">{d.numero}</span>
                      <span className="text-ink-muted"> · {formatJour(d.date_emission)}</span>
                    </span>
                    {/* Route Next.js qui relaie le PDF de l'API avec le jeton de session */}
                    <a href={`/admin/factures/${d.id}/pdf`} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center font-semibold text-orange-700 underline underline-offset-4">
                      Ouvrir le PDF
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {estComptable && facture && !facture.avoir_numero && (
              <details className="rounded-lg border border-border p-4">
                <summary className="min-h-11 cursor-pointer content-center font-semibold">Annuler par un avoir</summary>
                <div className="mt-4">
                  <FormulaireAvoir factureId={facture.id} numero={facture.numero} />
                </div>
              </details>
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
