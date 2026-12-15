"use client";

import { startTransition, useActionState, useState } from "react";
import { ChampTexte } from "@/components/champ-shadcn";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/champ";
import { sansReinitialiser } from "@/components/ui/formulaire";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { enregistrerPaiement, rembourserPaiement } from "@/app/admin/actions";
import { formatDate, formatPrix, MOYENS_PAIEMENT } from "@/lib/format";
import type { EtatFormulaire, MoyenPaiement, Paiement } from "@/lib/types";

// Moyens proposés à la saisie : la carte attend le paiement en ligne (D-021)
const MOYENS_SAISIE: MoyenPaiement[] = ["especes_livraison", "wave", "orange_money", "virement", "cheque"];

const AIDE_REFERENCE: Record<string, string> = {
  especes_livraison: "Facultatif (numéro du reçu remis par le livreur).",
  wave: "Obligatoire : identifiant de transaction du SMS Wave.",
  orange_money: "Obligatoire : identifiant de transaction du SMS Orange Money.",
  virement: "Obligatoire : référence du virement.",
  cheque: "Obligatoire : numéro du chèque.",
};

/** Formulaire d'encaissement : montant proposé = reste à payer. */
export function FormulairePaiement({ commandeId, reste }: { commandeId: number; reste: string }) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(enregistrerPaiement, {});
  const [moyen, setMoyen] = useState<MoyenPaiement>("especes_livraison");
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="space-y-4" noValidate>
      <Message erreur={etat.erreur} succes={etat.succes} />
      <input type="hidden" name="commande_id" value={commandeId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="moyen">Moyen de paiement</Label>
          <NativeSelect id="moyen" name="moyen" value={moyen} onChange={(e) => setMoyen(e.target.value as MoyenPaiement)} className="w-full">
            {MOYENS_SAISIE.map((m) => (
              <NativeSelectOption key={m} value={m}>
                {MOYENS_PAIEMENT[m]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <ChampTexte nom="montant" libelle="Montant reçu (FCFA)" inputMode="numeric" defaultValue={String(Number(reste))} required />
        <ChampTexte
          nom="reference_externe"
          libelle="Référence de la transaction"
          aide={AIDE_REFERENCE[moyen]}
          required={moyen !== "especes_livraison"}
          autoComplete="off"
        />
        <ChampTexte nom="note" libelle="Note (facultatif)" maxLength={500} />
      </div>
      <Button type="submit" disabled={enCours}>
        Enregistrer le paiement
      </Button>
    </form>
  );
}

/** Liste des paiements ; le comptable peut rembourser un paiement reçu. */
export function ListePaiements({ paiements, peutRembourser }: { paiements: Paiement[]; peutRembourser: boolean }) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(rembourserPaiement, {});
  if (paiements.length === 0) return <p className="text-ink-muted">Aucun paiement reçu.</p>;
  return (
    <div className="space-y-3">
      <Message erreur={etat.erreur} succes={etat.succes} />
      <ul className="divide-y divide-border">
        {paiements.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div>
              <p className="font-semibold">
                <span className={p.statut === "rembourse" ? "line-through" : undefined}>{formatPrix(p.montant)}</span> ·{" "}
                {MOYENS_PAIEMENT[p.moyen]}
                {p.statut === "rembourse" && <span className="ml-2 text-sm font-normal text-danger">Remboursé</span>}
              </p>
              <p className="text-sm text-ink-muted">
                {p.recu_le && formatDate(p.recu_le)}
                {p.reference_externe && <> · Réf. <span className="font-mono">{p.reference_externe}</span></>}
                {p.note && <> · {p.note}</>}
              </p>
            </div>
            {peutRembourser && p.statut === "reussi" && (
              <form
                action={action}
                onSubmit={(e) => {
                  e.preventDefault();
                  const motif = prompt("Motif du remboursement (obligatoire) :");
                  if (!motif || motif.trim().length < 3) return;
                  const donnees = new FormData(e.currentTarget);
                  donnees.set("motif", motif);
                  startTransition(() => action(donnees));
                }}
              >
                <input type="hidden" name="paiement_id" value={p.id} />
                <input type="hidden" name="motif" value="Remboursement" />
                <Button type="submit" variant="outline" disabled={enCours}>
                  Rembourser
                </Button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
