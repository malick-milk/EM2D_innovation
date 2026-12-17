import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { classesBouton } from "@/components/ui/classes";
import { ErreurApi, lireCategories, urlMedia } from "@/lib/api";
import { formatPrix } from "@/lib/format";
import { apiAdminJson, utilisateurConnecte } from "@/lib/session";
import type { ProduitAdmin } from "@/lib/types";
import { archiverProduit, supprimerImage } from "../../../actions";
import { FormulaireImage } from "../formulaire-image";
import { FormulaireProduit } from "../formulaire-produit";
import { Statut } from "../statut";
import { CarteStock, CarteTarifs } from "./stock";
import { LienRetour } from "@/components/lien-retour";
import { ICONES } from "@/lib/icones";

export const metadata: Metadata = { title: "Modifier un produit" };

export default function ModifierProduit({ params }: PageProps<"/admin/produits/[id]">) {
  return (
    <>
      <LienRetour href="/admin/produits">Produits</LienRetour>
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Contenu params={params} />
      </Suspense>
    </>
  );
}

async function Contenu({ params }: { params: PageProps<"/admin/produits/[id]">["params"] }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  let produit: ProduitAdmin;
  try {
    produit = await apiAdminJson<ProduitAdmin>(`/api/admin/produits/${id}`);
  } catch (erreur) {
    if (erreur instanceof ErreurApi && erreur.statut === 404) notFound();
    throw erreur;
  }
  const [categories, moi] = await Promise.all([lireCategories(), utilisateurConnecte()]);
  const peutSaisir = moi.role === "gestionnaire" || moi.role === "administrateur";

  return (
    <>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">{produit.nom}</h1>
        <Statut produit={produit} />
      </div>
      <p className="mt-1 text-sm text-ink-muted">
        Marge HT : {formatPrix(produit.marge_ht)} · Stock : {produit.stock_actuel}
        {produit.publie && produit.actif && (
          <>
            {" · "}
            <Link href={`/produits/${produit.slug}`} className="text-orange-700 underline">
              Voir sur la boutique <ICONES.externe aria-hidden className="ml-1 inline size-4 align-[-0.15em]" />
            </Link>
          </>
        )}
      </p>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_380px]">
        <section className="rounded-xl bg-white p-6">
          <h2 className="sr-only">Informations</h2>
          <FormulaireProduit produit={produit} categories={categories} />
        </section>

        <div className="space-y-6">
          <Suspense fallback={<p className="rounded-xl bg-white p-6 text-ink-muted">Chargement du stock…</p>}>
            <CarteStock produit={produit} peutSaisir={peutSaisir} />
            <CarteTarifs produit={produit} peutSaisir={peutSaisir} />
          </Suspense>
          <section className="rounded-xl bg-white p-6">
            <h2 className="text-lg font-semibold">Photos</h2>
            {produit.images.length > 0 && (
              <ul className="mt-4 grid grid-cols-3 gap-3">
                {produit.images.map((image) => (
                  <li key={image.id}>
                    <div className="relative aspect-square overflow-hidden rounded-lg bg-sable-100">
                      <Image src={urlMedia(image.url)} alt={image.texte_alternatif} fill unoptimized className="object-contain p-1" />
                    </div>
                    <form action={supprimerImage}>
                      <input type="hidden" name="id" value={produit.id} />
                      <input type="hidden" name="image_id" value={image.id} />
                      <button type="submit" className="mt-1 text-xs text-danger underline">
                        Supprimer
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4">
              <FormulaireImage produitId={produit.id} />
            </div>
          </section>

          {produit.actif && (
            <section className="rounded-xl bg-white p-6">
              <h2 className="text-lg font-semibold">Archiver</h2>
              <p className="mt-2 text-sm text-ink-muted">
                Le produit disparaît de la boutique mais reste dans l&apos;historique (anciennes commandes). On ne supprime jamais un produit.
              </p>
              <form action={archiverProduit} className="mt-4">
                <input type="hidden" name="id" value={produit.id} />
                <button type="submit" className={classesBouton("secondaire", true)}>
                  <ICONES.archiver aria-hidden className="size-4" />
                  Archiver ce produit
                </button>
              </form>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
