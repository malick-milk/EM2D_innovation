import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChampTexte } from "@/components/champ-shadcn";
import { buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErreurApi } from "@/lib/api";
import { descriptionZone, formatDate, formatJour, formatPrix } from "@/lib/format";
import { apiAdminJson, utilisateurConnecte } from "@/lib/session";
import type { DevisDetail, Zone } from "@/lib/types";
import { accepterDevis, actionDevis } from "../../../actions-gestion";
import { FormulaireAction } from "../../formulaire-action";
import { BadgeDevis } from "../badge-devis";
import { LienRetour } from "@/components/lien-retour";
import { ICONES } from "@/lib/icones";

export const metadata: Metadata = { title: "Devis" };

export default function PageUnDevis({ params }: PageProps<"/admin/devis/[id]">) {
  return (
    <>
      <LienRetour href="/admin/devis">Devis</LienRetour>
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Contenu params={params} />
      </Suspense>
    </>
  );
}

async function Contenu({ params }: Pick<PageProps<"/admin/devis/[id]">, "params">) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  let devis: DevisDetail;
  try {
    devis = await apiAdminJson<DevisDetail>(`/api/admin/devis/${id}`);
  } catch (erreur) {
    if (erreur instanceof ErreurApi && erreur.statut === 404) notFound();
    throw erreur;
  }
  const moi = await utilisateurConnecte();
  // Le comptable consulte ; seuls gestionnaire et administrateur font évoluer un devis
  const peutAgir = moi.role === "gestionnaire" || moi.role === "administrateur";
  const avecRemise = devis.lignes.some((l) => Number(l.remise_pct) > 0);

  return (
    <>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="font-mono text-2xl font-bold">{devis.numero}</h1>
        <BadgeDevis statut={devis.statut} />
        <a href={`/admin/devis/${devis.id}/pdf`} target="_blank" rel="noopener" className={buttonVariants({ variant: "outline" })}>
          <ICONES.pdf data-icon="inline-start" aria-hidden />
          PDF du devis
        </a>
      </div>
      <p className="mt-1 text-ink-muted">
        <Link href={`/admin/clients/${devis.client_id}`} className="font-semibold text-brun hover:text-orange-700">
          {devis.client_nom}
        </Link>
        {devis.client_telephone && <> · {devis.client_telephone}</>}
        {devis.client_email && <> · {devis.client_email}</>} · créé le {formatDate(devis.cree_le)} · valable jusqu&apos;au{" "}
        {formatJour(devis.valide_jusqu_au)}
      </p>
      {devis.commande_id && (
        <p className="mt-3 rounded-lg bg-success/10 px-4 py-3 text-success">
          Accepté : devenu la commande{" "}
          <Link href={`/admin/commandes/${devis.commande_id}`} className="font-mono font-semibold underline">
            {devis.commande_numero}
          </Link>
          .
        </p>
      )}
      {devis.notes && <p className="mt-3 whitespace-pre-line">{devis.notes}</p>}

      <section className="mt-6 rounded-xl bg-white p-6">
        <h2 className="sr-only">Lignes du devis</h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Désignation</TableHead>
              <TableHead className="text-right">Qté</TableHead>
              <TableHead className="text-right">Prix HT</TableHead>
              {avecRemise && <TableHead className="text-right">Remise</TableHead>}
              <TableHead className="text-right">TVA</TableHead>
              <TableHead className="text-right">Total HT</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {devis.lignes.map((l) => (
              <TableRow key={l.id}>
                <TableCell>{l.libelle}</TableCell>
                <TableCell className="text-right tabular-nums">{l.quantite}</TableCell>
                <TableCell className="text-right tabular-nums">{formatPrix(l.prix_unitaire_ht)}</TableCell>
                {avecRemise && <TableCell className="text-right tabular-nums">{Number(l.remise_pct) ? `${Number(l.remise_pct)} %` : "—"}</TableCell>}
                <TableCell className="text-right tabular-nums">{Number(l.taux_tva)} %</TableCell>
                <TableCell className="text-right tabular-nums">{formatPrix(l.total_ht)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            {(
              [
                ["Sous-total HT", devis.sous_total_ht],
                ["TVA", devis.total_tva],
                ["Total TTC", devis.total_ttc],
              ] as const
            ).map(([libelle, valeur]) => (
              <TableRow key={libelle}>
                <TableCell colSpan={avecRemise ? 5 : 4}>{libelle}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{formatPrix(valeur)}</TableCell>
              </TableRow>
            ))}
          </TableFooter>
        </Table>
      </section>

      {peutAgir && <Actions devis={devis} />}
    </>
  );
}

async function Actions({ devis }: { devis: DevisDetail }) {
  if (devis.statut === "brouillon") {
    return (
      <section className="mt-6 flex flex-wrap items-start gap-4 rounded-xl bg-white p-6">
        <Link href={`/admin/devis/${devis.id}/modifier`} className={buttonVariants({ variant: "outline" })}>
          <ICONES.modifier data-icon="inline-start" aria-hidden />
          Modifier
        </Link>
        <FormulaireAction action={actionDevis} bouton="Marquer comme envoyé au client" icone={ICONES.envoyer}>
          <input type="hidden" name="id" value={devis.id} />
          <input type="hidden" name="action" value="envoyer" />
        </FormulaireAction>
      </section>
    );
  }
  if (devis.statut === "expire") {
    return (
      <p className="mt-6 rounded-xl bg-white p-6 text-ink-muted">
        Ce devis a dépassé sa date de validité : les prix ont pu changer. Refaites un devis à jour pour ce client.{" "}
        <Link href={`/admin/devis/nouveau?client=${devis.client_id}`} className="font-semibold text-orange-700 underline">
          Nouveau devis
        </Link>
      </p>
    );
  }
  if (devis.statut !== "envoye") return null;

  const zones = (await apiAdminJson<Zone[]>("/api/admin/zones-livraison")).filter((z) => z.actif);
  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[2fr_1fr]">
      <section className="rounded-xl bg-white p-6">
        <h2 className="text-lg font-semibold">Le client accepte</h2>
        <p className="mt-1 text-sm text-ink-muted">
          Une commande « en attente » est créée aux prix du devis. Le stock sort quand vous la confirmerez, comme pour toute commande.
        </p>
        <FormulaireAction action={accepterDevis} bouton="Transformer en commande" icone={ICONES.convertir} enCours="Création de la commande…" className="mt-4 space-y-4">
          <input type="hidden" name="id" value={devis.id} />
          <div className="space-y-1">
            <Label htmlFor="zone_id">Remise</Label>
            <select id="zone_id" name="zone_id" className="h-11 w-full rounded-lg border border-input bg-white px-3">
              <option value="">Retrait au magasin (sans frais)</option>
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  Livraison : {z.nom} ({descriptionZone(z)})
                </option>
              ))}
            </select>
          </div>
          <ChampTexte nom="adresse" libelle="Adresse de livraison" aide="Seulement pour une livraison." />
        </FormulaireAction>
      </section>
      <section className="rounded-xl bg-white p-6">
        <h2 className="text-lg font-semibold">Le client refuse</h2>
        <p className="mt-1 mb-4 text-sm text-ink-muted">Le devis reste consultable ; il compte dans le taux de transformation.</p>
        <FormulaireAction action={actionDevis} bouton="Marquer comme refusé" variante="outline" icone={ICONES.refuse}>
          <input type="hidden" name="id" value={devis.id} />
          <input type="hidden" name="action" value="refuser" />
        </FormulaireAction>
      </section>
    </div>
  );
}
