import type { Metadata } from "next";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { descriptionZone } from "@/lib/format";
import { apiAdminJson } from "@/lib/session";
import type { Zone } from "@/lib/types";
import { FormulaireZone } from "./formulaire-zone";
import { EnTetePage } from "@/components/en-tete-page";

export const metadata: Metadata = { title: "Livraison" };

export default function PageLivraison() {
  return (
    <>
      <EnTetePage
        rubrique="/admin/livraison"
        titre="Zones de livraison"
        description={<>Les frais sont ajoutés au panier selon la zone choisie. Une zone désactivée n&apos;est plus proposée, mais les commandes passées la gardent.</>}
      />
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Zones />
      </Suspense>
    </>
  );
}

async function Zones() {
  const zones = await apiAdminJson<Zone[]>("/api/admin/zones-livraison");
  return (
    <div className="mt-6 space-y-6">
      {zones.length === 0 && (
        <p className="rounded-xl bg-warning/10 p-4 font-semibold text-warning">
          Aucune zone : la commande en ligne est fermée tant qu&apos;aucune zone n&apos;est créée.
        </p>
      )}
      {zones.map((zone) => (
        <Card key={zone.id}>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-3">
              {zone.nom}
              {!zone.actif && <Badge variant="outline">Désactivée</Badge>}
              <span className="text-sm font-normal text-ink-muted">{descriptionZone(zone)}</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <FormulaireZone zone={zone} />
          </CardContent>
        </Card>
      ))}
      <Card>
        <CardHeader>
          <CardTitle>Nouvelle zone</CardTitle>
        </CardHeader>
        <CardContent>
          <FormulaireZone />
        </CardContent>
      </Card>
    </div>
  );
}
