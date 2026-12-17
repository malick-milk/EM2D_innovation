"use client";

import { useActionState } from "react";
import { Champ, Message } from "@/components/ui/champ";
import { classesBouton } from "@/components/ui/classes";
import type { EtatFormulaire } from "@/lib/types";
import { ajouterImage } from "../../actions";
import { ICONES } from "@/lib/icones";

export function FormulaireImage({ produitId }: { produitId: number }) {
  // Ici, on laisse React vider le formulaire après l'envoi : c'est voulu (photo suivante)
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(ajouterImage, {});
  return (
    <form action={action} className="space-y-4">
      <Message erreur={etat.erreur} succes={etat.succes} />
      <input type="hidden" name="id" value={produitId} />
      <Champ libelle="Photo" name="fichier" type="file" accept="image/jpeg,image/png,image/webp" required aide="JPEG, PNG ou WebP, 2 Mo maximum. Fond clair uni de préférence." />
      <Champ libelle="Description de la photo" name="texte_alternatif" required minLength={3} maxLength={200} aide="Lue par les lecteurs d'écran : « Routeur vu de face, 4 antennes »" />
      <button type="submit" disabled={enCours} className={classesBouton("secondaire")}>
        <ICONES.photo aria-hidden className="size-4" />
        {enCours ? "Envoi…" : "Ajouter la photo"}
      </button>
    </form>
  );
}
