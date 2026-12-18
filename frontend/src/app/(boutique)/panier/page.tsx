import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { EtapesAchat } from "@/components/etapes-achat";
import { QuantitePanier } from "@/components/quantite-panier";
import { VisuelProduit } from "@/components/visuel-produit";
import { ICONES } from "@/lib/icones";
import { formatPrix } from "@/lib/format";
import { calculerPanier, lirePanier, MAX_QUANTITE } from "@/lib/panier";
import type { LigneCalculee } from "@/lib/types";
import { modifierQuantite, retirerProduits } from "./actions";

export const metadata: Metadata = { title: "Panier", robots: { index: false } };

export default function PagePanier() {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 sm:py-10">
      <EtapesAchat actuelle={1} />
      <h1 className="text-2xl font-bold sm:text-3xl">Votre panier</h1>
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement du panier…</p>}>
        <ContenuPanier />
      </Suspense>
    </div>
  );
}

async function ContenuPanier() {
  const lignes = await lirePanier();
  if (lignes.length === 0) return <PanierVide />;
  const calcul = await calculerPanier(lignes);

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        {calcul.retires.length > 0 && (
          <form action={retirerProduits} className="rounded-xl bg-warning/10 p-4 text-warning" role="status">
            {calcul.retires.map((id) => (
              <input key={id} type="hidden" name="produit_id" value={id} />
            ))}
            <p className="font-semibold">
              {calcul.retires.length === 1 ? "Un produit de votre panier n'est plus en vente." : `${calcul.retires.length} produits de votre panier ne sont plus en vente.`}
            </p>
            <Button type="submit" variant="outline" size="sm" className="mt-2 min-h-9">
              Les retirer du panier
            </Button>
          </form>
        )}

        {calcul.stock_insuffisant.length > 0 && (
          <p className="rounded-xl bg-warning/10 p-4 font-semibold text-warning" role="status">
            Le stock a changé : ajustez les quantités signalées ci-dessous pour pouvoir commander.
          </p>
        )}

        {calcul.lignes.length === 0 && <PanierVide />}

        <ul className="space-y-3">
          {calcul.lignes.map((ligne) => (
            <li key={ligne.produit_id} className="flex gap-4 rounded-xl bg-white p-4">
              {/* Le calcul du panier ne renvoie pas la catégorie : sans photo, icône neutre */}
              <VisuelProduit
                image={ligne.image ? { ...ligne.image, texte_alternatif: "" } : null}
                categorie=""
                taille="vignette"
                className="size-20 shrink-0 rounded-lg border border-border"
              />
              {/* Téléphone : infos puis « − 2 + … total » en dessous. Ordinateur : une ligne. */}
              <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
                <div className="min-w-0 flex-1">
                  <Link href={`/produits/${ligne.slug}`} className="font-semibold hover:text-orange-700">
                    {ligne.nom}
                  </Link>
                  <p className="text-sm text-ink-muted">
                    Réf. {ligne.reference} · {formatPrix(ligne.prix_unitaire_ttc)} l&apos;unité
                  </p>
                  {ligne.quantite_max !== null && <AlerteStock ligne={ligne} />}
                  <form action={modifierQuantite} className="mt-1">
                    <input type="hidden" name="produit_id" value={ligne.produit_id} />
                    <input type="hidden" name="quantite" value={0} />
                    <button type="submit" className="inline-flex min-h-8 items-center gap-1 text-sm text-ink-muted hover:text-danger hover:underline">
                      <ICONES.supprimer aria-hidden className="size-3.5" />
                      Retirer<span className="sr-only"> {ligne.nom}</span>
                    </button>
                  </form>
                </div>
                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <QuantitePanier
                    produitId={ligne.produit_id}
                    nom={ligne.nom}
                    quantite={ligne.quantite}
                    max={Math.min(ligne.quantite_max ?? MAX_QUANTITE, MAX_QUANTITE)}
                  />
                  <p className="text-lg font-bold whitespace-nowrap tabular-nums sm:w-32 sm:text-right">{formatPrix(ligne.total_ttc)}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {calcul.lignes.length > 0 && (
        // lg:sticky : sur ordinateur le récapitulatif et « Passer commande » restent à
        // l'écran pendant qu'on parcourt une longue liste
        <Card className="h-fit lg:sticky lg:top-6">
          <CardHeader>
            <CardTitle>Récapitulatif</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="flex justify-between">
              <span>
                {calcul.nombre_articles} article{calcul.nombre_articles > 1 ? "s" : ""}
              </span>
              <span className="tabular-nums">{formatPrix(calcul.sous_total_ttc)}</span>
            </p>
            {Number(calcul.total_tva) > 0 && (
              <p className="flex justify-between text-sm text-ink-muted">
                <span>dont TVA</span>
                <span className="tabular-nums">{formatPrix(calcul.total_tva)}</span>
              </p>
            )}
            <p className="text-sm text-ink-muted">Livraison : calculée à l&apos;étape suivante, selon votre zone.</p>
            <Separator />
            {calcul.stock_insuffisant.length > 0 ? (
              <p className="text-sm font-semibold text-warning">Ajustez votre panier pour commander.</p>
            ) : (
              <Link href="/commande" className={buttonVariants({ size: "lg", className: "w-full" })}>
                Passer commande
              </Link>
            )}
            <Link href="/boutique" className="block text-center text-sm font-semibold text-orange-700 underline underline-offset-4">
              Continuer mes achats
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/** Quantité demandée > stock : on le dit, et on propose d'ajuster en un clic. */
function AlerteStock({ ligne }: { ligne: LigneCalculee }) {
  const max = ligne.quantite_max ?? 0;
  return (
    <form action={modifierQuantite} className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <input type="hidden" name="produit_id" value={ligne.produit_id} />
      <input type="hidden" name="quantite" value={max} />
      <span role="status" className="font-semibold text-warning">
        {max === 0 ? "Rupture de stock" : `Plus que ${max} disponible${max > 1 ? "s" : ""}`}
      </span>
      <Button type="submit" variant="outline" size="sm" className="min-h-9">
        {max === 0 ? "Retirer du panier" : `Passer à ${max}`}
      </Button>
    </form>
  );
}

function PanierVide() {
  return (
    <div className="mt-6 rounded-xl bg-white p-10 text-center">
      <p className="text-lg font-semibold">Votre panier est vide.</p>
      <Link href="/boutique" className={buttonVariants({ className: "mt-4" })}>
        Découvrir la boutique
      </Link>
    </div>
  );
}
