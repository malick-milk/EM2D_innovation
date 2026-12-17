import { Badge } from "@/components/ui/badge";
import { LIBELLES_BON } from "@/lib/format";
import type { StatutBon } from "@/lib/types";

const COULEURS: Record<StatutBon, string> = {
  brouillon: "bg-sable/40 text-brun",
  envoye: "bg-orange-100 text-orange-700",
  partiellement_recu: "bg-warning/10 text-warning",
  recu: "bg-success/10 text-success",
  annule: "bg-danger/10 text-danger",
};

export function BadgeBon({ statut }: { statut: StatutBon }) {
  return <Badge className={COULEURS[statut]}>{LIBELLES_BON[statut]}</Badge>;
}
