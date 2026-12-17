import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChampTexte } from "@/components/champ-shadcn";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { parametre } from "@/lib/format";
import { apiAdminJson } from "@/lib/session";
import type { Fournisseur, Page, ProduitStock } from "@/lib/types";
import { creerBon } from "../../../actions";
import { FormulaireAction } from "../../formulaire-action";
import { LignesProduits } from "../../lignes-produits";
import { LienRetour } from "@/components/lien-retour";

export const metadata: Metadata = { title: "Nouveau bon de commande" };

export default function NouveauBon({ searchParams }: PageProps<"/admin/achats/nouveau">) {
  return (
    <>
      <LienRetour href="/admin/achats">Achats</LienRetour>
      <h1 className="mt-2 text-2xl font-bold">Nouveau bon de commande</h1>
      <p className="mt-1 text-ink-muted">
        Le bon reste un brouillon modifiable jusqu&apos;à ce que vous le marquiez « envoyé ». Prix vide : le prix enregistré chez ce
        fournisseur, sinon le dernier coût moyen du produit.
      </p>
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Formulaire searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Formulaire({ searchParams }: Pick<PageProps<"/admin/achats/nouveau">, "searchParams">) {
  const produitInitial = Number(parametre((await searchParams).produit)) || undefined;
  const [fournisseurs, produits] = await Promise.all([
    apiAdminJson<Fournisseur[]>("/api/admin/fournisseurs?actifs=true"),
    apiAdminJson<Page<ProduitStock>>("/api/admin/stock?taille=200"),
  ]);
  if (fournisseurs.length === 0) {
    return (
      <p className="mt-6 rounded-xl bg-white p-6">
        Aucun fournisseur actif.{" "}
        <Link href="/admin/fournisseurs" className="font-semibold text-orange-700 underline underline-offset-4">
          Ajoutez d&apos;abord un fournisseur
        </Link>
        .
      </p>
    );
  }
  return (
    <section className="mt-6 max-w-4xl rounded-xl bg-white p-6">
      <FormulaireAction action={creerBon} bouton="Créer le brouillon" enCours="Création…" className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="fournisseur_id">Fournisseur</Label>
            <select id="fournisseur_id" name="fournisseur_id" required className="h-11 w-full rounded-lg border border-input bg-white px-3">
              {fournisseurs.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nom}
                </option>
              ))}
            </select>
          </div>
          <ChampTexte nom="date_livraison_prevue" libelle="Livraison prévue" type="date" />
        </div>
        <LignesProduits produits={produits.elements} avecPrix initial={produitInitial} />
        <div className="space-y-1">
          <Label htmlFor="notes">Notes</Label>
          <Textarea id="notes" name="notes" rows={2} />
        </div>
      </FormulaireAction>
    </section>
  );
}
