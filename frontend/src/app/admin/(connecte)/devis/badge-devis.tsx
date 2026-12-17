import { Badge } from "@/components/ui/badge";
import { LIBELLES_DEVIS } from "@/lib/format";
import type { StatutDevis } from "@/lib/types";

const COULEURS: Record<StatutDevis, string> = {
  brouillon: "bg-sable/40 text-brun",
  envoye: "bg-orange-100 text-orange-700",
  accepte: "bg-success/10 text-success",
  refuse: "bg-danger/10 text-danger",
  expire: "bg-warning/10 text-warning",
};

export function BadgeDevis({ statut }: { statut: StatutDevis }) {
  return <Badge className={COULEURS[statut]}>{LIBELLES_DEVIS[statut]}</Badge>;
}
