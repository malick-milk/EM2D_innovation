import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChampTexte } from "@/components/champ-shadcn";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { descriptionZone } from "@/lib/format";
import { apiAdminJson } from "@/lib/session";
import type { Page, ProduitStock, Zone } from "@/lib/types";
import { creerVenteInterne } from "../../../actions";
import { FormulaireAction } from "../../formulaire-action";
import { LignesProduits } from "../../lignes-produits";

export const metadata: Metadata = { title: "Saisir une vente" };

export default function NouvelleVente() {
  return (
    <>
      <Link href="/admin/commandes" className="text-sm text-orange-700 underline">
        ← Commandes
      </Link>
      <h1 className="mt-2 text-2xl font-bold">Saisir une vente</h1>
      <p className="mt-1 text-ink-muted">
        Vente au magasin, par téléphone ou WhatsApp (ERP-04). Mêmes prix et mêmes règles de stock que la boutique en ligne.
      </p>
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Formulaire />
      </Suspense>
    </>
  );
}

async function Formulaire() {
  const [produits, zones] = await Promise.all([
    apiAdminJson<Page<ProduitStock>>("/api/admin/stock?taille=200"),
    apiAdminJson<Zone[]>("/api/admin/zones-livraison"),
  ]);
  return (
    <section className="mt-6 max-w-4xl rounded-xl bg-white p-6">
      <FormulaireAction action={creerVenteInterne} bouton="Enregistrer la vente" enCours="Enregistrement…" className="space-y-6">
        <LignesProduits produits={produits.elements} montrerStock />

        <fieldset className="space-y-4">
          <legend className="mb-2 font-semibold">Client</legend>
          <p className="text-sm text-ink-muted">Retrouvé par son téléphone ou son e-mail s&apos;il a déjà acheté ; sinon une fiche est créée.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <ChampTexte nom="nom" libelle="Nom" required />
            <ChampTexte nom="telephone" libelle="Téléphone" type="tel" required />
            <ChampTexte nom="email" libelle="E-mail (facultatif)" type="email" />
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-2 font-semibold">Remise</legend>
          <div className="space-y-1">
            <Label htmlFor="zone_id">Mode</Label>
            <select id="zone_id" name="zone_id" className="h-11 w-full rounded-lg border border-input bg-white px-3">
              <option value="">Retrait au magasin (sans frais)</option>
              {zones
                .filter((z) => z.actif)
                .map((z) => (
                  <option key={z.id} value={z.id}>
                    Livraison : {z.nom} ({descriptionZone(z)})
                  </option>
                ))}
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <ChampTexte nom="adresse" libelle="Adresse de livraison" aide="Seulement pour une livraison." />
            <ChampTexte nom="ville" libelle="Ville" />
          </div>
          <label className="flex min-h-11 items-start gap-3">
            <input type="checkbox" name="remise_immediate" defaultChecked className="mt-1 size-5 accent-orange-700" />
            <span>
              Vente au comptoir : le client repart avec ses articles.
              <span className="block text-sm text-ink-muted">
                La commande est confirmée puis livrée tout de suite (sortie de stock et facture). Ignoré pour une livraison, qui suit le
                cycle habituel.
              </span>
            </span>
          </label>
        </fieldset>

        <div className="space-y-1">
          <Label htmlFor="notes">Notes</Label>
          <Textarea id="notes" name="notes" rows={2} />
        </div>
      </FormulaireAction>
    </section>
  );
}
