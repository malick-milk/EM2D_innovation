import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BadgeStatut } from "@/components/commande";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErreurApi } from "@/lib/api";
import { formatDate, formatPrix } from "@/lib/format";
import { apiAdminJson } from "@/lib/session";
import type { Client, CommandeResume, Page } from "@/lib/types";
import { LienRetour } from "@/components/lien-retour";
import { ICONES } from "@/lib/icones";
import { EtatVide } from "@/components/etat-vide";

export const metadata: Metadata = { title: "Fiche client" };

export default function FicheClient({ params }: PageProps<"/admin/clients/[id]">) {
  return (
    <>
      <LienRetour href="/admin/clients">Clients</LienRetour>
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Fiche params={params} />
      </Suspense>
    </>
  );
}

async function Fiche({ params }: Pick<PageProps<"/admin/clients/[id]">, "params">) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  let client: Client;
  let commandes: Page<CommandeResume>;
  try {
    [client, commandes] = await Promise.all([
      apiAdminJson<Client>(`/api/admin/clients/${id}`),
      apiAdminJson<Page<CommandeResume>>(`/api/admin/commandes?client_id=${id}&taille=100`),
    ]);
  } catch (erreur) {
    if (erreur instanceof ErreurApi && erreur.statut === 404) notFound();
    throw erreur;
  }

  return (
    <div className="mt-4 space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">{client.raison_sociale ?? client.nom}</h1>
        {client.type_client === "entreprise" && <Badge variant="secondary">Entreprise</Badge>}
        {client.a_un_compte && <Badge variant="outline">A un compte</Badge>}
        <Link href={`/admin/devis/nouveau?client=${client.id}`} className={`${buttonVariants({ variant: "outline" })} ml-auto`}>
          <ICONES.ajouter data-icon="inline-start" aria-hidden />
          Faire un devis
        </Link>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Coordonnées</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-[max-content_1fr]">
            {client.raison_sociale && (
              <>
                <dt className="text-ink-muted">Contact</dt>
                <dd>{client.nom}</dd>
              </>
            )}
            {client.ninea && (
              <>
                <dt className="text-ink-muted">NINEA</dt>
                <dd>{client.ninea}</dd>
              </>
            )}
            <dt className="text-ink-muted">E-mail</dt>
            <dd>{client.email ?? "—"}</dd>
            <dt className="text-ink-muted">Téléphone</dt>
            <dd>{client.telephone ?? "—"}</dd>
            <dt className="text-ink-muted">Adresse</dt>
            <dd>{[client.adresse, client.ville].filter(Boolean).join(", ") || "—"}</dd>
            <dt className="text-ink-muted">Offres commerciales</dt>
            <dd>{client.consentement_marketing ? "Accepte" : "Refuse"}</dd>
            <dt className="text-ink-muted">Client depuis</dt>
            <dd>{formatDate(client.cree_le)}</dd>
          </dl>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Commandes ({commandes.total})</CardTitle>
        </CardHeader>
        <CardContent>
          {commandes.total === 0 ? (
            <p className="text-center">
              <EtatVide>Aucune commande.</EtatVide>
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Numéro</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Total TTC</TableHead>
                  <TableHead>Statut</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {commandes.elements.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <Link href={`/admin/commandes/${c.id}`} className="font-mono font-semibold text-orange-700 underline-offset-4 hover:underline">
                        {c.numero}
                      </Link>
                    </TableCell>
                    <TableCell>{formatDate(c.cree_le)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatPrix(c.total_ttc)}</TableCell>
                    <TableCell>
                      <BadgeStatut statut={c.statut} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
