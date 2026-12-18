import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { EtapesAchat } from "@/components/etapes-achat";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatPrix } from "@/lib/format";
import { ICONES } from "@/lib/icones";
import { calculerPanier, lirePanier, lireZones } from "@/lib/panier";
import { sessionFacultative } from "@/lib/session";
import { FormulaireCommande, type OptionZone } from "./formulaire-commande";

export const metadata: Metadata = { title: "Commander", robots: { index: false } };

export default function PageCommande() {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 sm:py-10">
      <EtapesAchat actuelle={2} />
      <h1 className="text-2xl font-bold sm:text-3xl">Finaliser ma commande</h1>
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Commande />
      </Suspense>
    </div>
  );
}

async function Commande() {
  const lignes = await lirePanier();
  if (lignes.length === 0) redirect("/panier");
  const [calcul, zones, utilisateur] = await Promise.all([calculerPanier(lignes), lireZones(), sessionFacultative()]);
  if (calcul.lignes.length === 0 || calcul.retires.length > 0 || calcul.stock_insuffisant.length > 0) redirect("/panier");

  if (zones.length === 0) {
    return (
      <p className="mt-6 rounded-xl bg-white p-6">
        La commande en ligne est momentanément indisponible.{" "}
        <Link href="/contact?sujet=commande" className="font-semibold text-orange-700 underline underline-offset-4">
          Contactez-nous
        </Link>{" "}
        : nous prenons votre commande directement.
      </p>
    );
  }

  // Le total exact de chaque zone est calculé par l'API, pas par le navigateur
  const options: OptionZone[] = await Promise.all(
    zones.map(async (zone) => {
      const avecZone = await calculerPanier(lignes, zone.id);
      return { zone, frais: avecZone.frais_livraison ?? zone.frais, total: avecZone.total_ttc };
    }),
  );
  const client = utilisateur?.role === "client" ? utilisateur : null;

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_340px]">
      <div>
        {/* Téléphone : le récapitulatif complet est sous le formulaire. Ce résumé
            repliable rappelle le montant avant de remplir (<details> : sans JS). */}
        <details className="group mb-6 rounded-xl border border-border bg-white lg:hidden">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 font-semibold [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2">
              <ICONES.panierAchat aria-hidden className="size-4 text-orange-700" />
              {calcul.nombre_articles} article{calcul.nombre_articles > 1 ? "s" : ""}
            </span>
            <span className="flex items-center gap-2 tabular-nums">
              {formatPrix(calcul.sous_total_ttc)}
              <ICONES.suivant aria-hidden className="size-4 transition-transform group-open:rotate-90" />
            </span>
          </summary>
          <ul className="space-y-2 border-t border-border px-4 py-3 text-sm">
            {calcul.lignes.map((ligne) => (
              <li key={ligne.produit_id} className="flex justify-between gap-3">
                <span>
                  {ligne.quantite} × {ligne.nom}
                </span>
                <span className="shrink-0 tabular-nums">{formatPrix(ligne.total_ttc)}</span>
              </li>
            ))}
          </ul>
        </details>
        {!client && (
          <p className="mb-6 rounded-xl bg-orange-100 p-4">
            Pas besoin de compte pour commander.{" "}
            <Link href="/connexion?suite=/commande" className="font-semibold text-orange-700 underline underline-offset-4">
              Se connecter
            </Link>{" "}
            pour retrouver vos commandes dans votre espace.
          </p>
        )}
        <FormulaireCommande options={options} nom={client?.nom_complet ?? ""} email={client?.email ?? ""} />
      </div>

      <Card className="hidden h-fit lg:sticky lg:top-6 lg:block">
        <CardHeader>
          <CardTitle>Votre commande</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <ul className="space-y-2 text-sm">
            {calcul.lignes.map((ligne) => (
              <li key={ligne.produit_id} className="flex justify-between gap-3">
                <span>
                  {ligne.quantite} × {ligne.nom}
                </span>
                <span className="shrink-0 tabular-nums">{formatPrix(ligne.total_ttc)}</span>
              </li>
            ))}
          </ul>
          <Separator />
          <p className="flex justify-between font-semibold">
            <span>Sous-total</span>
            <span className="tabular-nums">{formatPrix(calcul.sous_total_ttc)}</span>
          </p>
          <p className="text-sm text-ink-muted">+ livraison selon la zone choisie.</p>
          <Link href="/panier" className="block text-sm font-semibold text-orange-700 underline underline-offset-4">
            Modifier le panier
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
