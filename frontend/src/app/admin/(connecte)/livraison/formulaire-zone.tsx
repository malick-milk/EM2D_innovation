"use client";

import { useActionState } from "react";
import { ChampTexte } from "@/components/champ-shadcn";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/champ";
import { sansReinitialiser } from "@/components/ui/formulaire";
import { enregistrerZone } from "@/app/admin/actions";
import type { EtatFormulaire, Zone } from "@/lib/types";

/** Création (sans zone) ou modification d'une zone de livraison. */
export function FormulaireZone({ zone }: { zone?: Zone }) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(enregistrerZone, {});
  const p = zone ? `z${zone.id}-` : "nouvelle-"; // ids uniques : plusieurs formulaires par page
  const montant = (v: string | null | undefined) => (v ? String(Number(v)) : "");
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="space-y-4" noValidate>
      <Message erreur={etat.erreur} succes={etat.succes} />
      {zone && <input type="hidden" name="id" value={zone.id} />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ChampTexte nom="nom" id={`${p}nom`} libelle="Nom de la zone" defaultValue={zone?.nom} required />
        <ChampTexte nom="frais" id={`${p}frais`} libelle="Frais (FCFA)" inputMode="numeric" defaultValue={montant(zone?.frais)} required />
        <ChampTexte nom="seuil_gratuite" id={`${p}seuil`} libelle="Offerte dès (FCFA)" inputMode="numeric" defaultValue={montant(zone?.seuil_gratuite)} aide="Vide : jamais offerte." />
        <ChampTexte nom="delai_jours" id={`${p}delai`} libelle="Délai (jours)" type="number" min={0} max={60} defaultValue={zone?.delai_jours ?? 1} required />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" name="actif" defaultChecked={zone?.actif ?? true} className="size-5 accent-orange-700" />
          Proposée aux clients
        </label>
        <Button type="submit" disabled={enCours} variant={zone ? "outline" : "default"}>
          {zone ? "Enregistrer" : "Créer la zone"}
        </Button>
      </div>
    </form>
  );
}
