import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Pagination } from "@/components/pagination";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatPrix, parametre } from "@/lib/format";
import { apiAdminJson, utilisateurConnecte } from "@/lib/session";
import type { AlerteStock, Page, ProduitStock, ResumeStock } from "@/lib/types";
import { saisirInventaireInitial } from "../../actions";
import { FormulaireAction } from "../formulaire-action";
import { EnTetePage } from "@/components/en-tete-page";

export const metadata: Metadata = { title: "Stock" };

const TAILLE = 50;

export default function PageStock({ searchParams }: PageProps<"/admin/stock">) {
  return (
    <>
      <EnTetePage
        rubrique="/admin/stock"
        titre="Stock"
        description={<>Un seul lieu de stockage. Chaque variation est un mouvement daté et signé : vente confirmée, réception fournisseur, ajustement motivé. Le stock ne se modifie jamais directement.</>}
      />
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Contenu searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenu({ searchParams }: Pick<PageProps<"/admin/stock">, "searchParams">) {
  const params = await searchParams;
  const q = parametre(params.q)?.trim() ?? "";
  const page = Math.max(1, Number(parametre(params.page)) || 1);
  const recherche = new URLSearchParams({ page: String(page), taille: String(TAILLE), ...(q && { q }) });
  const [resume, alertes, produits, moi] = await Promise.all([
    apiAdminJson<ResumeStock>("/api/admin/stock/resume"),
    apiAdminJson<AlerteStock[]>("/api/admin/stock/alertes"),
    apiAdminJson<Page<ProduitStock>>(`/api/admin/stock?${recherche}`),
    utilisateurConnecte(),
  ]);
  const peutSaisir = moi.role === "gestionnaire" || moi.role === "administrateur";
  const sansStockInitial = produits.elements.filter((p) => !p.a_des_mouvements);

  return (
    <>
      <dl className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Chiffre titre="Valeur du stock (coût moyen)" valeur={formatPrix(resume.valeur)} />
        <Chiffre titre="Produits en rupture" valeur={String(resume.ruptures)} alerte={resume.ruptures > 0} />
        <Chiffre titre="Stock bas" valeur={String(resume.stock_bas)} alerte={resume.stock_bas > 0} />
        <Chiffre titre="Bons fournisseurs en cours" valeur={String(resume.bons_en_cours)} lien="/admin/achats?en_cours=1" />
      </dl>

      {alertes.length > 0 && (
        <section className="mt-8 rounded-xl bg-white p-6">
          <h2 className="text-xl font-semibold">À réapprovisionner</h2>
          <Table className="mt-4">
            <TableCaption className="sr-only">Produits au seuil d&apos;alerte ou en rupture</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>Produit</TableHead>
                <TableHead>État</TableHead>
                <TableHead className="text-right">Stock / seuil</TableHead>
                <TableHead className="text-right">Déjà commandé</TableHead>
                <TableHead>
                  <span className="sr-only">Action</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {alertes.map((a) => (
                <TableRow key={a.id}>
                  <TableCell>
                    <Link href={`/admin/produits/${a.id}`} className="font-semibold hover:text-orange-700">
                      {a.nom}
                    </Link>
                    <span className="block font-mono text-sm text-ink-muted">{a.reference}</span>
                  </TableCell>
                  <TableCell>
                    {a.niveau === "rupture" ? (
                      <Badge className="bg-danger/10 text-danger">Rupture</Badge>
                    ) : (
                      <Badge className="bg-warning/10 text-warning">Stock bas</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {a.stock_actuel} / {a.seuil_alerte}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{a.en_commande || "—"}</TableCell>
                  <TableCell className="text-right">
                    {peutSaisir && (
                      <Link href={`/admin/achats/nouveau?produit=${a.id}`} className="font-semibold text-orange-700 underline underline-offset-4">
                        Commander
                      </Link>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      )}

      {peutSaisir && sansStockInitial.length > 0 && (
        <section className="mt-8 rounded-xl bg-white p-6">
          <h2 className="text-xl font-semibold">Inventaire initial</h2>
          <p className="mt-1 text-sm text-ink-muted">
            À faire une fois, au démarrage : comptez chaque produit en rayon et saisissez sa quantité et son coût d&apos;achat. Ensuite, toute
            correction passe par un ajustement motivé, depuis la fiche du produit. Laissez 0 pour un produit absent.
          </p>
          <FormulaireAction action={saisirInventaireInitial} bouton="Enregistrer l'inventaire" className="mt-4 space-y-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Produit</TableHead>
                  <TableHead className="w-32">Quantité</TableHead>
                  <TableHead className="w-44">Coût unitaire HT</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sansStockInitial.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <input type="hidden" name="produit_id" value={p.id} />
                      <label htmlFor={`inv-q-${p.id}`} className="font-semibold">
                        {p.nom}
                      </label>
                      <span className="block font-mono text-sm text-ink-muted">{p.reference}</span>
                    </TableCell>
                    <TableCell>
                      <Input id={`inv-q-${p.id}`} name="quantite" type="number" min={0} defaultValue={0} inputMode="numeric" />
                    </TableCell>
                    <TableCell>
                      <label htmlFor={`inv-c-${p.id}`} className="sr-only">
                        Coût unitaire de {p.nom}
                      </label>
                      <Input id={`inv-c-${p.id}`} name="cout" inputMode="decimal" defaultValue={Number(p.prix_achat_ref) ? String(Number(p.prix_achat_ref)) : ""} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </FormulaireAction>
        </section>
      )}

      <section className="mt-8 rounded-xl bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-xl font-semibold">Tous les produits</h2>
          <form role="search">
            <label htmlFor="q" className="sr-only">
              Rechercher un produit
            </label>
            <input id="q" name="q" type="search" defaultValue={q} placeholder="Référence ou nom" className="min-h-11 w-64 rounded-full border border-border bg-white px-4" />
          </form>
        </div>
        <Table className="mt-4">
          <TableCaption className="sr-only">{produits.total} produits</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Produit</TableHead>
              <TableHead className="text-right">Stock</TableHead>
              <TableHead className="text-right">Coût moyen HT</TableHead>
              <TableHead className="text-right">Valeur</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {produits.elements.map((p) => (
              <TableRow key={p.id}>
                <TableCell>
                  <Link href={`/admin/produits/${p.id}`} className="font-semibold hover:text-orange-700">
                    {p.nom}
                  </Link>
                  <span className="block font-mono text-sm text-ink-muted">{p.reference}</span>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {p.stock_actuel}
                  {p.stock_actuel <= p.seuil_alerte && <span className="ml-1 text-warning">●<span className="sr-only"> sous le seuil</span></span>}
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatPrix(p.prix_achat_ref)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatPrix(p.valeur_stock)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Pagination page={page} total={produits.total} taille={TAILLE} lien={(n) => `/admin/stock?${new URLSearchParams({ ...(q && { q }), page: String(n) })}`} />
      </section>
    </>
  );
}

function Chiffre({ titre, valeur, alerte = false, lien }: { titre: string; valeur: string; alerte?: boolean; lien?: string }) {
  // <dl> n'accepte que dt/dd (ou un div qui les groupe) : le lien va DANS le dd
  return (
    <div className="rounded-xl bg-white p-5">
      <dt className="text-sm text-ink-muted">{titre}</dt>
      <dd className={`mt-2 text-2xl font-bold tabular-nums ${alerte ? "text-danger" : ""}`}>
        {lien ? (
          <Link href={lien} className="hover:text-orange-700 hover:underline">
            {valeur}
          </Link>
        ) : (
          valeur
        )}
      </dd>
    </div>
  );
}
