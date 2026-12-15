import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { urlMedia } from "@/lib/api";
import { formatPrix } from "@/lib/format";
import { calculerPanier, lirePanier, MAX_QUANTITE } from "@/lib/panier";
import type { LigneCalculee } from "@/lib/types";
import { modifierQuantite, retirerProduits } from "./actions";

export const metadata: Metadata = { title: "Panier", robots: { index: false } };

export default function PagePanier() {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-6 py-10">
      <h1 className="text-3xl font-bold">Votre panier</h1>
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
            <li key={ligne.produit_id} className="flex flex-wrap items-center gap-4 rounded-xl bg-white p-4">
              <div className="relative size-20 shrink-0 overflow-hidden rounded-lg bg-cream">
                {ligne.image ? (
                  <Image src={urlMedia(ligne.image.url)} alt="" fill unoptimized className="object-contain p-1" />
                ) : (
                  <span aria-hidden className="flex h-full items-center justify-center text-2xl font-bold text-sand">
                    {ligne.nom.slice(0, 1)}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <Link href={`/produits/${ligne.slug}`} className="font-semibold hover:text-bleu">
                  {ligne.nom}
                </Link>
                <p className="text-sm text-ink-muted">
                  Réf. {ligne.reference} · {formatPrix(ligne.prix_unitaire_ttc)} l&apos;unité
                </p>
                {ligne.quantite_max !== null && <AlerteStock ligne={ligne} />}
              </div>
              {/* Un petit formulaire par ligne : fonctionne sans JavaScript. La clé change
                  avec la quantité : React 19 remet le formulaire à son état initial après
                  l'action ; une nouvelle clé force un formulaire neuf, à la bonne valeur. */}
              <form key={`${ligne.produit_id}-${ligne.quantite}`} action={modifierQuantite} className="flex items-center gap-2">
                <input type="hidden" name="produit_id" value={ligne.produit_id} />
                <label htmlFor={`quantite-${ligne.produit_id}`} className="sr-only">
                  Quantité de {ligne.nom}
                </label>
                <select
                  id={`quantite-${ligne.produit_id}`}
                  name="quantite"
                  defaultValue={ligne.quantite}
                  className="h-11 rounded-lg border border-input bg-white px-3 tabular-nums"
                >
                  {Array.from({ length: Math.max(10, ligne.quantite) }, (_, i) => i + 1)
                    .filter((n) => n <= MAX_QUANTITE)
                    .map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                </select>
                <Button type="submit" variant="outline">
                  Mettre à jour
                </Button>
              </form>
              <p className="w-32 text-right font-semibold tabular-nums">{formatPrix(ligne.total_ttc)}</p>
              <form action={modifierQuantite}>
                <input type="hidden" name="produit_id" value={ligne.produit_id} />
                <input type="hidden" name="quantite" value={0} />
                <Button type="submit" variant="link" className="px-0 text-danger">
                  Retirer
                </Button>
              </form>
            </li>
          ))}
        </ul>
      </div>

      {calcul.lignes.length > 0 && (
        <Card className="h-fit">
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
            <Link href="/boutique" className="block text-center text-sm font-semibold text-bleu underline underline-offset-4">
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
