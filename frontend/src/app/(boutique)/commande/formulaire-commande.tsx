"use client";

import { useActionState, useState } from "react";
import { ChampTexte as Champ } from "@/components/champ-shadcn";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/champ";
import { sansReinitialiser } from "@/components/ui/formulaire";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { descriptionZone, formatPrix } from "@/lib/format";
import type { EtatFormulaire, Zone } from "@/lib/types";
import { passerCommande } from "./actions";
import { TexteEtat } from "@/components/ui/texte-etat";

export type OptionZone = { zone: Zone; frais: string; total: string };

export function FormulaireCommande({
  options,
  nom,
  email,
}: {
  options: OptionZone[];
  nom: string;
  email: string;
}) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(
    passerCommande,
    {},
  );
  const [entreprise, setEntreprise] = useState(false);
  const [zoneChoisie, setZoneChoisie] = useState<number | null>(
    options.length === 1 ? options[0].zone.id : null,
  );
  const erreurs = etat.champs ?? {};
  const total = options.find((o) => o.zone.id === zoneChoisie)?.total;

  return (
    <form
      action={action}
      onSubmit={sansReinitialiser(action)}
      className="space-y-8"
      noValidate
    >
      <Message erreur={etat.erreur} />

      {/* La carte enveloppe le fieldset : une <legend> se dessine sinon SUR le bord.
          min-w-0 : un fieldset refuse sinon de rétrécir sous la largeur de son contenu */}
      <div className="rounded-xl bg-white p-6">
        <fieldset className="min-w-0 space-y-4">
          <legend className="mb-4 text-lg font-semibold">
            1. Vos coordonnées
          </legend>
          <div className="flex flex-wrap gap-4">
            {(["particulier", "entreprise"] as const).map((type) => (
              <label key={type} className="flex min-h-11 items-center gap-2">
                <input
                  type="radio"
                  name="type_client"
                  value={type}
                  defaultChecked={type === "particulier"}
                  onChange={() => setEntreprise(type === "entreprise")}
                  className="size-5 accent-orange-700"
                />
                {type === "particulier" ? "Particulier" : "Entreprise"}
              </label>
            ))}
          </div>
          {entreprise && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Champ
                nom="raison_sociale"
                libelle="Raison sociale"
                autoComplete="organization"
                erreur={erreurs.raison_sociale}
              />
              <Champ
                nom="ninea"
                libelle="NINEA (facultatif)"
                aide="Pour faire figurer votre NINEA sur la facture."
              />
            </div>
          )}
          <Champ
            nom="nom"
            libelle={entreprise ? "Nom du contact" : "Nom complet"}
            autoComplete="name"
            defaultValue={nom}
            required
            erreur={erreurs.nom}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Champ
              nom="telephone"
              libelle="Téléphone"
              type="tel"
              autoComplete="tel"
              placeholder="77 123 45 67"
              required
              erreur={erreurs.telephone}
              aide="Le livreur vous appelle à ce numéro."
            />
            <Champ
              nom="email"
              libelle="E-mail (facultatif)"
              type="email"
              autoComplete="email"
              defaultValue={email}
            />
          </div>
        </fieldset>
      </div>

      <div className="rounded-xl bg-white p-6">
        <fieldset className="min-w-0 space-y-4">
          <legend className="mb-4 text-lg font-semibold">2. Livraison</legend>
          <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
            <Champ
              nom="adresse"
              libelle="Adresse"
              autoComplete="street-address"
              placeholder="Quartier, rue, point de repère"
              required
              erreur={erreurs.adresse}
            />
            <Champ
              nom="ville"
              libelle="Ville"
              autoComplete="address-level2"
              required
              erreur={erreurs.ville}
            />
          </div>
          <div
            role="radiogroup"
            aria-labelledby="titre-zone"
            aria-describedby={erreurs.zone_id ? "zone-erreur" : undefined}
            className="space-y-2"
          >
            <p id="titre-zone" className="font-medium">
              Zone de livraison
            </p>
            {options.map(({ zone, frais, total }) => (
              <label
                key={zone.id}
                className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border p-3 has-checked:border-orange-700 has-checked:bg-orange-100"
              >
                <input
                  type="radio"
                  name="zone_id"
                  value={zone.id}
                  checked={zoneChoisie === zone.id}
                  onChange={() => setZoneChoisie(zone.id)}
                  className="size-5 accent-orange-700"
                />
                <span className="min-w-40 flex-1">
                  <span className="font-semibold">{zone.nom}</span>
                  <span className="block text-sm text-ink-muted">
                    {descriptionZone(zone)}
                  </span>
                </span>
                <span className="ml-8 text-sm tabular-nums sm:ml-0 sm:text-right">
                  {Number(frais) === 0 ? "Offerte" : `+ ${formatPrix(frais)}`}
                  <span className="block font-semibold">
                    {formatPrix(total)}
                  </span>
                </span>
              </label>
            ))}
            {erreurs.zone_id && (
              <TexteEtat type="erreur" id="zone-erreur" className="text-sm">{erreurs.zone_id}</TexteEtat>
            )}
          </div>
          <div className="space-y-1">
            <Label htmlFor="notes">
              Précisions pour la livraison (facultatif)
            </Label>
            <Textarea
              id="notes"
              name="notes"
              rows={3}
              maxLength={1000}
              placeholder="Horaires, étage, personne à demander…"
            />
          </div>
        </fieldset>
      </div>

      <div className="space-y-4 rounded-xl bg-white p-6">
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            name="consentement_marketing"
            className="mt-0.5 size-5 shrink-0 accent-orange-700"
          />
          <span className="text-sm">
            J&apos;accepte de recevoir les offres d&apos;EM2D Innovation
            (facultatif, désinscription à tout moment).
          </span>
        </label>
        <p className="text-sm text-ink-muted">
          Vos coordonnées servent à traiter et livrer votre commande. Nous vous
          appelons pour la confirmer et convenir du paiement.
        </p>
        {/* Piège à robots : invisible pour un humain */}
        <div className="hidden" aria-hidden>
          <label htmlFor="site_web">Ne pas remplir</label>
          <input
            id="site_web"
            name="site_web"
            tabIndex={-1}
            autoComplete="off"
          />
        </div>
        <Button
          type="submit"
          variant="promo"
          size="lg"
          disabled={enCours}
          className="w-full"
        >
          {enCours
            ? "Envoi de la commande…"
            : total
              ? `Commander · ${formatPrix(total)}`
              : "Commander"}
        </Button>
      </div>
    </form>
  );
}
