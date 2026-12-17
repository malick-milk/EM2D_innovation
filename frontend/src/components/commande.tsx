import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ETAPES_COMMANDE, formatPrix, LIBELLES_STATUT } from "@/lib/format";
import type { LigneCommande, StatutCommande } from "@/lib/types";
import { ICONES_STATUT_COMMANDE } from "@/lib/icones";

/** Pastille de statut : la couleur aide, le texte suffit (accessibilité 6.8). */
export function BadgeStatut({ statut }: { statut: StatutCommande }) {
  const couleurs: Record<StatutCommande, string> = {
    en_attente: "bg-warning/15 text-warning",
    confirmee: "bg-orange-100 text-orange-700",
    preparee: "bg-orange-100 text-orange-700",
    expediee: "bg-sable text-brun",
    livree: "bg-success/15 text-success",
    annulee: "bg-danger/10 text-danger",
  };
  const Icone = ICONES_STATUT_COMMANDE[statut];
  return (
    <Badge className={cn("h-auto gap-1.5 px-2.5 py-1 text-sm font-semibold [&>svg]:size-3.5!", couleurs[statut])}>
      <Icone aria-hidden />
      {LIBELLES_STATUT[statut]}
    </Badge>
  );
}

/** Frise des étapes : où en est la commande. */
export function FriseStatut({ statut }: { statut: StatutCommande }) {
  if (statut === "annulee") return <BadgeStatut statut="annulee" />;
  const position = ETAPES_COMMANDE.indexOf(statut);
  return (
    <ol className="grid grid-cols-5 gap-2 text-center text-xs sm:text-sm">
      {ETAPES_COMMANDE.map((etape, i) => (
        <li key={etape} aria-current={i === position ? "step" : undefined} className="space-y-2">
          <span className={cn("block h-2 rounded-full", i <= position ? "bg-orange-700" : "bg-border")} />
          {/* hyphens-auto : « pré-paration » se coupe proprement sur 360 px (lang="fr" sur <html>) */}
          <span className={cn("block hyphens-auto break-words", i === position ? "font-semibold text-brun" : "text-ink-muted")}>{LIBELLES_STATUT[etape]}</span>
        </li>
      ))}
    </ol>
  );
}

type Totaux = { sous_total_ht: string; total_tva: string; frais_livraison: string; total_ttc: string };

/** Lignes et totaux d'une commande (prix figés au moment de la commande). */
export function TableauCommande({ lignes, totaux }: { lignes: LigneCommande[]; totaux: Totaux }) {
  return (
    <div className="space-y-3">
      <ul className="divide-y divide-border">
        {lignes.map((l) => (
          <li key={l.produit_id} className="flex justify-between gap-4 py-2">
            <span>
              {l.quantite} × {l.libelle}
            </span>
            <span className="shrink-0 tabular-nums">{formatPrix(l.total_ttc)}</span>
          </li>
        ))}
      </ul>
      <dl className="space-y-1 border-t border-border pt-3">
        {Number(totaux.total_tva) > 0 && (
          <div className="flex justify-between text-sm text-ink-muted">
            <dt>dont TVA</dt>
            <dd className="tabular-nums">{formatPrix(totaux.total_tva)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt>Livraison</dt>
          <dd className="tabular-nums">{Number(totaux.frais_livraison) === 0 ? "Offerte" : formatPrix(totaux.frais_livraison)}</dd>
        </div>
        <div className="flex justify-between text-lg font-bold">
          <dt>Total</dt>
          <dd className="tabular-nums">{formatPrix(totaux.total_ttc)}</dd>
        </div>
      </dl>
    </div>
  );
}
