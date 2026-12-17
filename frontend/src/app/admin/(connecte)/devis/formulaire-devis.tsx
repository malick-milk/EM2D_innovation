import { ChampTexte } from "@/components/champ-shadcn";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { DevisDetail, Page, ProduitStock } from "@/lib/types";
import { enregistrerDevis } from "../../actions-gestion";
import { FormulaireAction } from "../formulaire-action";
import { LignesProduits } from "../lignes-produits";

/**
 * Formulaire de devis, en création comme en modification (brouillon seulement).
 * Client : une fiche existante (venue de la fiche client ou du devis modifié)
 * OU des coordonnées saisies ; l'API retrouve ou crée la fiche.
 */
export function FormulaireDevis({
  produits,
  devis,
  client,
}: {
  produits: Page<ProduitStock>;
  devis?: DevisDetail;
  client?: { id: number; nom: string };
}) {
  const fiche = devis ? { id: devis.client_id, nom: devis.client_nom } : client;
  return (
    <section className="mt-6 max-w-4xl rounded-xl bg-white p-6">
      <FormulaireAction
        action={enregistrerDevis}
        bouton={devis ? "Enregistrer les modifications" : "Créer le devis"}
        className="space-y-6"
      >
        {devis && <input type="hidden" name="id" value={devis.id} />}
        <LignesProduits
          produits={produits.elements}
          avecPrix
          avecRemise
          aidePrix="Vide : prix catalogue"
          lignesInitiales={devis?.lignes.map((l) => ({
            produit_id: l.produit_id,
            quantite: l.quantite,
            prix: l.prix_unitaire_ht,
            remise: l.remise_pct,
          }))}
        />

        <fieldset className="space-y-4">
          <legend className="mb-2 font-semibold">Client</legend>
          {fiche ? (
            <p>
              <input type="hidden" name="client_id" value={fiche.id} />
              Fiche client : <strong>{fiche.nom}</strong>
            </p>
          ) : (
            <>
              <p className="text-sm text-ink-muted">Retrouvé par son téléphone ou son e-mail s&apos;il est déjà connu ; sinon une fiche est créée.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <ChampTexte nom="nom" libelle="Nom ou raison sociale" required />
                <ChampTexte nom="telephone" libelle="Téléphone" type="tel" required />
                <ChampTexte nom="email" libelle="E-mail (facultatif)" type="email" />
                <ChampTexte nom="ville" libelle="Ville (facultatif)" />
              </div>
            </>
          )}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <ChampTexte
            nom="valide_jusqu_au"
            libelle="Valable jusqu'au"
            type="date"
            defaultValue={devis?.valide_jusqu_au}
            aide="Vide : 30 jours. Passé cette date, le devis est « expiré »."
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="notes">Notes (imprimées sur le devis)</Label>
          <Textarea id="notes" name="notes" rows={3} defaultValue={devis?.notes ?? ""} placeholder="Conditions, délai de livraison…" />
        </div>
      </FormulaireAction>
    </section>
  );
}
