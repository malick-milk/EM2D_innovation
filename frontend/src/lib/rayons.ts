import {
  BatteryCharging,
  Droplets,
  Gauge,
  HardDrive,
  Laptop,
  type LucideIcon,
  Monitor,
  Mouse,
  Network,
  Package,
  Printer,
  Router,
  Sprout,
  Wifi,
} from "lucide-react";

/**
 * Identité visuelle de chaque rayon (DESIGN_SYSTEM §9) : icône, fond pastel,
 * accroche. Les sous-catégories héritent du fond de leur rayon et ont leur icône.
 * Une catégorie créée plus tard au back-office reçoit l'icône « paquet » par défaut.
 */
export type Rayon = { icone: LucideIcon; fond: string; accent: string; accroche: string };

export const RAYONS: Record<string, Rayon> = {
  // Couples fond/accent vérifiés (DESIGN_SYSTEM §9.2) : tous ≥ 4,5:1
  informatique: { icone: Monitor, fond: "bg-sable", accent: "text-brun", accroche: "Ordinateurs, stockage, accessoires" },
  reseaux: { icone: Network, fond: "bg-orange-100", accent: "text-orange-700", accroche: "Routeurs, switchs, Wi-Fi" },
  bureautique: { icone: Printer, fond: "bg-sable-100", accent: "text-orange-800", accroche: "Imprimantes, onduleurs" },
  agriculture: { icone: Sprout, fond: "bg-vert-100", accent: "text-success", accroche: "Irrigation, capteurs connectés" },
};

const SOUS_CATEGORIES: Record<string, { icone: LucideIcon; rayon: string }> = {
  "ordinateurs-portables": { icone: Laptop, rayon: "informatique" },
  stockage: { icone: HardDrive, rayon: "informatique" },
  accessoires: { icone: Mouse, rayon: "informatique" },
  routeurs: { icone: Router, rayon: "reseaux" },
  switchs: { icone: Network, rayon: "reseaux" },
  "wi-fi": { icone: Wifi, rayon: "reseaux" },
  imprimantes: { icone: Printer, rayon: "bureautique" },
  onduleurs: { icone: BatteryCharging, rayon: "bureautique" },
  irrigation: { icone: Droplets, rayon: "agriculture" },
  capteurs: { icone: Gauge, rayon: "agriculture" },
};

const PAR_DEFAUT: Rayon = { icone: Package, fond: "bg-sable-100", accent: "text-brun", accroche: "Voir les produits" };

/** Icône et couleurs d'une catégorie (rayon ou sous-catégorie), par son slug. */
export function visuelCategorie(slug: string): Rayon {
  const sous = SOUS_CATEGORIES[slug];
  if (sous) return { ...(RAYONS[sous.rayon] ?? PAR_DEFAUT), icone: sous.icone };
  return RAYONS[slug] ?? PAR_DEFAUT;
}
