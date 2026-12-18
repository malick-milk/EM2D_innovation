"use client";

import Form from "next/form";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { TRIS, type Tri } from "@/lib/tris";
import { ICONES } from "@/lib/icones";

type Props = {
  q?: string;
  categorie?: string;
  tri: Tri;
  disponible: boolean;
};

/**
 * Tri et filtre « en stock » de la boutique.
 *
 * C'est un vrai formulaire GET : le choix part dans l'URL (/boutique?tri=prix_asc),
 * donc la page reste partageable, le bouton Retour fonctionne et le serveur fait le
 * tri. next/form navigue sans recharger la page ; onChange envoie le formulaire dès
 * qu'on change une valeur. Sans JavaScript, le bouton « Appliquer » prend le relais.
 */
export function BarreTri({ q, categorie, tri, disponible }: Props) {
  return (
    <Form
      action="/boutique"
      onChange={(e) => e.currentTarget.requestSubmit()}
      className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-end sm:gap-4"
    >
      {/* Les filtres déjà choisis voyagent avec le formulaire ; la page, elle,
          revient à 1 puisque la liste change. */}
      {q && <input type="hidden" name="q" value={q} />}
      {categorie && <input type="hidden" name="categorie" value={categorie} />}

      <label className="flex min-h-11 cursor-pointer items-center gap-2 shrink-0 rounded-full border border-border bg-white px-3 text-sm font-medium sm:px-4 has-[:checked]:border-success has-[:checked]:bg-vert-100 has-[:checked]:text-success has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50">
        <input type="checkbox" name="disponible" value="true" defaultChecked={disponible} className="size-4 accent-success" />
        En stock<span className="hidden sm:inline">&nbsp;uniquement</span>
      </label>

      <label className="flex items-center gap-2 text-sm">
        <ICONES.trier aria-hidden className="size-4 text-ink-muted" />
        {/* Sur téléphone le libellé reste lu par les lecteurs d'écran (sr-only) */}
        <span className="sr-only text-ink-muted sm:not-sr-only">Trier par</span>
        <NativeSelect name="tri" defaultValue={tri} className="min-w-40 sm:min-w-44">
          {Object.entries(TRIS)
            .filter(([valeur]) => q || valeur !== "pertinence")
            .map(([valeur, libelle]) => (
            <NativeSelectOption key={valeur} value={valeur}>
              {libelle}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>

      <noscript>
        <button type="submit" className="min-h-11 rounded-full bg-brun px-4 text-sm font-semibold text-white">
          Appliquer
        </button>
      </noscript>
    </Form>
  );
}
