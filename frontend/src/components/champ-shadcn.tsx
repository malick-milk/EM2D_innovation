import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TexteEtat } from "@/components/ui/texte-etat";

/**
 * Champ accessible bâti sur les composants shadcn : libellé relié (htmlFor/id),
 * aide et erreur annoncées par les lecteurs d'écran (aria-describedby).
 * `id` est facultatif : à préciser quand plusieurs formulaires partagent la page.
 */
export function ChampTexte({
  nom,
  libelle,
  erreur,
  aide,
  id,
  ...props
}: { nom: string; libelle: string; erreur?: string; aide?: string } & ComponentProps<typeof Input>) {
  const champ = id ?? nom;
  const decrit = erreur ? `${champ}-erreur` : aide ? `${champ}-aide` : undefined;
  return (
    <div className="space-y-1">
      <Label htmlFor={champ}>{libelle}</Label>
      <Input id={champ} name={nom} aria-invalid={erreur ? true : undefined} aria-describedby={decrit} {...props} />
      {aide && !erreur && (
        <p id={`${champ}-aide`} className="text-sm text-ink-muted">
          {aide}
        </p>
      )}
      {erreur && (
        <TexteEtat type="erreur" id={`${champ}-erreur`} className="text-sm">
          {erreur}
        </TexteEtat>
      )}
    </div>
  );
}
