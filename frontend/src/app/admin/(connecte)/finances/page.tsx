import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { GraphiqueMensuel } from "@/components/graphique-mensuel";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatJour, formatPrix, LIBELLES_TRANCHE, lirePeriode, parametre } from "@/lib/format";
import { apiAdminJson } from "@/lib/session";
import type { Kpi } from "@/lib/types";
import { cn } from "@/lib/utils";
import { FiltrePeriode } from "../filtre-periode";
import { Barres, Evolution, RaccourcisPeriode, Tuile } from "../indicateurs";
import { EnTetePage } from "@/components/en-tete-page";
import { ICONES } from "@/lib/icones";
import { EtatVide } from "@/components/etat-vide";

export const metadata: Metadata = { title: "Finances" };

export default function PageFinances({ searchParams }: PageProps<"/admin/finances">) {
  return (
    <>
      <EnTetePage
        rubrique="/admin/finances"
        titre="Finances"
        description={<>Indicateurs de gestion calculés en direct depuis les ventes, les paiements, les dépenses et le stock.</>}
      />
      <Suspense fallback={<p className="mt-6 text-ink-muted">Calcul des indicateurs…</p>}>
        <Contenu searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenu({ searchParams }: Pick<PageProps<"/admin/finances">, "searchParams">) {
  const params = await searchParams;
  const demande = lirePeriode(parametre(params.debut), parametre(params.fin));
  const kpi = await apiAdminJson<Kpi>(`/api/admin/finances/kpi?${new URLSearchParams(demande)}`);
  const { periode } = kpi;
  const requete = new URLSearchParams({ debut: periode.debut, fin: periode.fin });

  return (
    <>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <FiltrePeriode debut={periode.debut} fin={periode.fin} />
        <div className="flex flex-wrap gap-2">
          <a href={`/admin/finances/rapport/xlsx?${requete}`} className={buttonVariants({ variant: "outline" })}>
            <ICONES.excel data-icon="inline-start" aria-hidden />
            Exporter en Excel
          </a>
          <a href={`/admin/finances/rapport/pdf?${requete}`} target="_blank" rel="noopener" className={buttonVariants()}>
            <ICONES.pdf data-icon="inline-start" aria-hidden />
            Rapport PDF
          </a>
        </div>
      </div>
      <RaccourcisPeriode base="/admin/finances" debut={periode.debut} fin={periode.fin} />
      <p className="mt-3 text-sm text-ink-muted">
        Du {formatJour(periode.debut)} au {formatJour(periode.fin)} ({periode.jours} jours), comparé au {formatJour(periode.precedente_debut)}{" "}
        – {formatJour(periode.precedente_fin)}.
      </p>

      {/* Le chiffre de tête : un seul par vue */}
      <section className="mt-6 rounded-xl bg-brun p-6 text-white">
        <h2 className="text-sm font-semibold text-white/80">Résultat de la période</h2>
        <p className={cn("mt-1 text-4xl font-bold sm:text-5xl", Number(kpi.resultat.valeur) < 0 && "text-orange-clair")}>{formatPrix(kpi.resultat.valeur)}</p>
        <Evolution c={kpi.resultat} sombre />
        <p className="mt-3 text-sm text-white/80">
          Marge brute {formatPrix(kpi.marge_brute.valeur)} + revenus divers {formatPrix(kpi.revenus_divers.valeur)} − charges{" "}
          {formatPrix(kpi.charges.valeur)}. Les achats de marchandises n&apos;y sont pas : ils sont déjà dans le coût des ventes.
        </p>
      </section>

      <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tuile libelle="Chiffre d'affaires HT" icone={ICONES.chiffreAffaires} c={kpi.ca_ht} />
        <Tuile libelle="Marge brute" icone={ICONES.marge} c={kpi.marge_brute} detail={`Taux de marge : ${Number(kpi.taux_marge.valeur).toLocaleString("fr-FR")} %`} />
        <Tuile libelle="Commandes" icone={ICONES.commandes} c={kpi.nb_commandes} format="entier" />
        <Tuile libelle="Panier moyen HT" icone={ICONES.panier} c={kpi.panier_moyen} />
        <Tuile libelle="Encaissements" icone={ICONES.encaissements} c={kpi.encaissements} detail="Paiements reçus (TTC)" />
        <Tuile libelle="Charges" icone={ICONES.charges} c={kpi.charges} hausseMauvaise />
        <Tuile libelle="Revenus divers" icone={ICONES.revenus} c={kpi.revenus_divers} />
        <Tuile libelle="Achats de marchandises" icone={ICONES.achats} c={kpi.achats_marchandises} detail="Suivi à part, hors résultat" neutre />
      </ul>

      <section className="mt-6 rounded-xl bg-white p-6">
        <h2 className="text-lg font-semibold">Les 12 derniers mois</h2>
        <p className="mb-4 text-sm text-ink-muted">Par mois de confirmation des commandes, jusqu&apos;au mois de fin de la période.</p>
        <GraphiqueMensuel points={kpi.mois} />
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl bg-white p-6">
          <h2 className="text-lg font-semibold">Ventes par rayon</h2>
          <Barres
            lignes={kpi.par_categorie.map((c) => ({ nom: c.categorie, valeur: Number(c.ca_ht), detail: `marge ${formatPrix(c.marge_brute)}` }))}
            vide="Aucune vente sur la période."
          />
        </section>
        <section className="rounded-xl bg-white p-6">
          <h2 className="text-lg font-semibold">Créances clients</h2>
          <p className="text-sm text-ink-muted">
            Commandes livrées pas encore payées : <strong className="text-brun">{formatPrix(kpi.creances.total)}</strong> ({kpi.creances.nombre}{" "}
            commande{kpi.creances.nombre > 1 ? "s" : ""}), par ancienneté depuis la livraison. À la date du jour.
          </p>
          <Barres
            lignes={kpi.creances.tranches.map((t) => ({
              nom: LIBELLES_TRANCHE[t.tranche],
              valeur: Number(t.montant),
              detail: `${t.nombre} commande${t.nombre > 1 ? "s" : ""}`,
              alerte: t.tranche === "61-90" || t.tranche === "plus-90",
            }))}
            garderZeros
          />
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[3fr_2fr]">
        <section className="min-w-0 rounded-xl bg-white p-6">
          <h2 className="text-lg font-semibold">Produits les plus vendus</h2>
          <Table>
            <TableCaption className="sr-only">Top produits de la période, par chiffre d&apos;affaires</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>Produit</TableHead>
                <TableHead className="text-right">Qté</TableHead>
                <TableHead className="text-right">CA HT</TableHead>
                <TableHead className="text-right">Marge</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {kpi.top_produits.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-ink-muted">
                  <EtatVide>Aucune vente sur la période.</EtatVide>
                </TableCell>
                </TableRow>
              )}
              {kpi.top_produits.map((p) => (
                <TableRow key={p.produit_id}>
                  <TableCell>
                    <Link href={`/admin/produits/${p.produit_id}`} className="font-semibold hover:text-orange-700">
                      {p.nom}
                    </Link>
                    <span className="block font-mono text-xs text-ink-muted">{p.reference}</span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{p.quantite}</TableCell>
                  <TableCell className="text-right whitespace-nowrap tabular-nums">{formatPrix(p.ca_ht)}</TableCell>
                  <TableCell className="text-right whitespace-nowrap tabular-nums">{formatPrix(p.marge_brute)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
        <section className="h-fit rounded-xl bg-white p-6">
          <h2 className="text-lg font-semibold">Stock et devis</h2>
          <dl className="mt-3 divide-y divide-border">
            <Ligne terme="Valeur du stock (au coût d'achat)" valeur={formatPrix(kpi.stock.valeur)} />
            <Ligne
              terme="Rotation annuelle"
              valeur={kpi.stock.rotation_annuelle ? `${Number(kpi.stock.rotation_annuelle).toLocaleString("fr-FR")} fois` : "—"}
              aide="Coût des ventes ramené à l'année ÷ valeur du stock actuel"
            />
            <Ligne terme="Couverture" valeur={kpi.stock.jours_de_stock ? `${Math.round(Number(kpi.stock.jours_de_stock))} jours de ventes` : "—"} />
            <Ligne terme="Ruptures / stock bas" valeur={`${kpi.stock.ruptures} / ${kpi.stock.stock_bas}`} lien="/admin/stock" />
            <Ligne
              terme="Devis émis / acceptés"
              valeur={`${kpi.devis.emis} / ${kpi.devis.acceptes}`}
              aide={kpi.devis.taux_transformation ? `Taux de transformation : ${Number(kpi.devis.taux_transformation).toLocaleString("fr-FR")} %` : undefined}
              lien="/admin/devis"
            />
          </dl>
        </section>
      </div>
    </>
  );
}

function Ligne({ terme, valeur, aide, lien }: { terme: string; valeur: string; aide?: string; lien?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 py-3">
      <dt className="text-ink-muted">
        {lien ? (
          <Link href={lien} className="underline-offset-4 hover:text-orange-700 hover:underline">
            {terme}
          </Link>
        ) : (
          terme
        )}
        {aide && <span className="block text-xs">{aide}</span>}
      </dt>
      <dd className="font-semibold">{valeur}</dd>
    </div>
  );
}
