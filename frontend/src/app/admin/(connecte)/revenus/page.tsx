import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChampTexte } from "@/components/champ-shadcn";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { aujourdhuiDakar, formatJour, formatPrix, lirePeriode, NATURES_REVENU, parametre } from "@/lib/format";
import { apiAdminJson } from "@/lib/session";
import type { ListeMontants, NatureRevenu, Revenu, RevenuConsolide } from "@/lib/types";
import { cn } from "@/lib/utils";
import { enregistrerRevenu, supprimerRevenu } from "../../actions-gestion";
import { FiltrePeriode } from "../filtre-periode";
import { FormulaireAction } from "../formulaire-action";
import { EnTetePage } from "@/components/en-tete-page";
import { ICONES } from "@/lib/icones";
import { EtatVide } from "@/components/etat-vide";

export const metadata: Metadata = { title: "Revenus divers" };

export default function PageRevenus({ searchParams }: PageProps<"/admin/revenus">) {
  return (
    <>
      <EnTetePage
        rubrique="/admin/revenus"
        titre="Revenus"
        description={<>Les ventes s&apos;enregistrent toutes seules (paiements des commandes). Ici, ce qui entre en dehors des ventes : subvention, apport de l&apos;exploitant, produit exceptionnel.</>}
      />
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Contenu searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const LIBELLE_ORIGINE = (origine: string) =>
  origine === "vente" ? "Vente encaissée" : (NATURES_REVENU[origine as NatureRevenu] ?? origine);

async function Contenu({ searchParams }: Pick<PageProps<"/admin/revenus">, "searchParams">) {
  const params = await searchParams;
  const periode = lirePeriode(parametre(params.debut), parametre(params.fin));
  const consolide = parametre(params.vue) === "tout";
  const aModifier = parametre(params.modifier) ?? "";
  const recherche = new URLSearchParams(periode);
  const lien = (vue: string) => `/admin/revenus?${new URLSearchParams({ ...periode, ...(vue && { vue }) })}`;

  return (
    <>
      <nav aria-label="Vue" className="mt-6 flex flex-wrap gap-2">
        {(
          [
            ["", "Revenus divers"],
            ["tout", "Tous les revenus (ventes comprises)"],
          ] as const
        ).map(([vue, libelle]) => (
          <Link
            key={vue || "divers"}
            href={lien(vue)}
            aria-current={(vue === "tout") === consolide ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold",
              (vue === "tout") === consolide ? "border-orange-700 bg-orange-700 text-white" : "border-border bg-white hover:bg-orange-100",
            )}
          >
            {libelle}
          </Link>
        ))}
      </nav>
      <div className="mt-4">
        <FiltrePeriode debut={periode.debut} fin={periode.fin}>
          {consolide && <input type="hidden" name="vue" value="tout" />}
        </FiltrePeriode>
      </div>
      {consolide ? (
        <Consolide recherche={recherche} />
      ) : (
        <Divers recherche={recherche} aModifier={aModifier} />
      )}
    </>
  );
}

async function Consolide({ recherche }: { recherche: URLSearchParams }) {
  const lignes = await apiAdminJson<ListeMontants<RevenuConsolide>>(`/api/admin/revenus/consolides?${recherche}`);
  return (
    <section className="mt-6 rounded-xl bg-white">
      <Table>
        <TableCaption className="px-4 pb-4 text-left">
          Vue consolidée (ERP-07) : paiements reçus et revenus divers. Sans dates, le mois en cours.
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Origine</TableHead>
            <TableHead>Référence</TableHead>
            <TableHead className="text-right">Montant</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {lignes.elements.length === 0 && (
            <TableRow>
              <TableCell colSpan={4} className="text-center text-ink-muted">
                  <EtatVide>Aucun revenu sur cette période.</EtatVide>
                </TableCell>
            </TableRow>
          )}
          {lignes.elements.map((l, i) => (
            <TableRow key={`${l.reference}-${i}`}>
              <TableCell className="whitespace-nowrap">{formatJour(l.date_revenu)}</TableCell>
              <TableCell>{LIBELLE_ORIGINE(l.origine)}</TableCell>
              <TableCell className={l.origine === "vente" ? "font-mono" : undefined}>{l.reference}</TableCell>
              <TableCell className="text-right whitespace-nowrap tabular-nums">{formatPrix(l.montant)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={3}>
              Total ({lignes.nombre} ligne{lignes.nombre > 1 ? "s" : ""})
            </TableCell>
            <TableCell className="text-right font-semibold whitespace-nowrap tabular-nums">{formatPrix(lignes.total)}</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </section>
  );
}

async function Divers({ recherche, aModifier }: { recherche: URLSearchParams; aModifier: string }) {
  const revenus = await apiAdminJson<ListeMontants<Revenu>>(`/api/admin/revenus?${recherche}`);
  const enCours = revenus.elements.find((r) => String(r.id) === aModifier);
  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_22rem]">
      <section className="min-w-0 rounded-xl bg-white">
        <Table>
          <TableCaption className="sr-only">Revenus divers</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Libellé</TableHead>
              <TableHead>Nature</TableHead>
              <TableHead className="text-right">Montant</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {revenus.elements.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-ink-muted">
                  <EtatVide>Aucun revenu divers sur cette période.</EtatVide>
                </TableCell>
              </TableRow>
            )}
            {revenus.elements.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="whitespace-nowrap">{formatJour(r.date_revenu)}</TableCell>
                <TableCell className="font-semibold">{r.libelle}</TableCell>
                <TableCell>{NATURES_REVENU[r.nature]}</TableCell>
                <TableCell className="text-right whitespace-nowrap tabular-nums">{formatPrix(r.montant)}</TableCell>
                <TableCell>
                  <div className="flex justify-end gap-2">
                    <Link href={`/admin/revenus?modifier=${r.id}`} className={buttonVariants({ variant: "outline" })}>
                      <ICONES.modifier data-icon="inline-start" aria-hidden />
                      Modifier<span className="sr-only"> « {r.libelle} »</span>
                    </Link>
                    <form action={supprimerRevenu}>
                      <input type="hidden" name="id" value={r.id} />
                      <Button type="submit" variant="ghost" className="text-danger">
                        <ICONES.supprimer data-icon="inline-start" aria-hidden />
                        Supprimer<span className="sr-only"> « {r.libelle} »</span>
                      </Button>
                    </form>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          {revenus.nombre > 0 && (
            <TableFooter>
              <TableRow>
                <TableCell colSpan={3}>Total</TableCell>
                <TableCell className="text-right font-semibold whitespace-nowrap tabular-nums">{formatPrix(revenus.total)}</TableCell>
                <TableCell />
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </section>
      <section className="h-fit rounded-xl bg-white p-6">
        <h2 className="mb-4 text-lg font-semibold">{enCours ? "Modifier le revenu" : "Nouveau revenu divers"}</h2>
        {/* key : changer de revenu à modifier remonte le formulaire avec ses valeurs */}
        <FormulaireAction key={enCours?.id ?? "nouveau"} action={enregistrerRevenu} viderApresSucces={!enCours} bouton={enCours ? "Enregistrer" : "Ajouter le revenu"}>
          {enCours && <input type="hidden" name="id" value={enCours.id} />}
          <ChampTexte nom="libelle" libelle="Libellé" required minLength={3} maxLength={200} defaultValue={enCours?.libelle} />
          <div className="space-y-1">
            <Label htmlFor="nature">Nature</Label>
            <select id="nature" name="nature" required defaultValue={enCours?.nature ?? "subvention"} className="h-11 w-full rounded-lg border border-input bg-white px-3">
              {Object.entries(NATURES_REVENU).map(([valeur, libelle]) => (
                <option key={valeur} value={valeur}>
                  {libelle}
                </option>
              ))}
            </select>
          </div>
          <ChampTexte nom="montant" libelle="Montant (FCFA)" required inputMode="decimal" defaultValue={enCours?.montant} />
          <ChampTexte nom="date_revenu" libelle="Date" type="date" required defaultValue={enCours?.date_revenu ?? aujourdhuiDakar()} />
        </FormulaireAction>
        {enCours && (
          <Link href="/admin/revenus" className="mt-3 inline-block text-sm text-orange-700 underline">
            Annuler la modification
          </Link>
        )}
      </section>
    </div>
  );
}
