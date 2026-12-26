import type { LucideIcon } from "lucide-react";
import { ICONES_GUIDE } from "@/lib/icones";
import type { FichePortable, ReponsesGuide, Usage } from "@/lib/types";

/**
 * Guide « Votre portable » (D-039) : les cinq questions, dans l'ordre.
 *
 * Fichier ordinaire (ni « use client » ni « server-only ») : la page du guide, la
 * fiche produit et le formulaire du back-office lisent les MÊMES libellés. Les
 * valeurs (« neuf », « creation »…) sont celles des Literal de l'API.
 */

export type Choix = {
  valeur: string;
  titre: string;
  texte: string;
  icone: LucideIcon;
  /** Fond pastel et couleur de l'illustration : couples vérifiés ≥ 4,5:1 (DESIGN_SYSTEM §9.2) */
  fond: string;
  accent: string;
};

export type Question = {
  cle: keyof ReponsesGuide;
  etiquette: string; // court, pour la barre de progression et le récapitulatif
  titre: string;
  aide: string;
  choix: Choix[];
};

const ORANGE = { fond: "bg-orange-100", accent: "text-orange-700" };
const VERT = { fond: "bg-vert-100", accent: "text-success" };
const SABLE = { fond: "bg-sable", accent: "text-brun" };
const SABLE_DOUX = { fond: "bg-sable-100", accent: "text-orange-800" };

const { etat, systeme, usage, budget, mobilite } = ICONES_GUIDE;

export const QUESTIONS: Question[] = [
  {
    cle: "etat",
    etiquette: "État",
    titre: "Neuf ou reconditionné ?",
    aide: "Un ordinateur reconditionné est testé, nettoyé et remis en état par nos techniciens : il coûte moins cher.",
    choix: [
      { valeur: "neuf", titre: "Neuf", texte: "Dernière génération, garantie 2 ans", icone: etat.neuf, ...ORANGE },
      { valeur: "reconditionne", titre: "Reconditionné", texte: "Testé et remis en état, prix réduit", icone: etat.reconditionne, ...VERT },
      { valeur: "egal", titre: "Peu importe", texte: "Montrez-moi les deux", icone: etat.egal, ...SABLE },
    ],
  },
  {
    cle: "systeme",
    etiquette: "Système",
    titre: "Vous êtes plutôt PC ou Mac ?",
    aide: "Un PC fonctionne sous Windows ; un Mac, d'Apple, sous macOS. Les deux font très bien la bureautique et Internet.",
    choix: [
      { valeur: "pc", titre: "PC", texte: "Windows, le plus grand choix de modèles et de prix", icone: systeme.pc, ...SABLE },
      { valeur: "mac", titre: "Mac", texte: "macOS, idéal si vous avez déjà un iPhone", icone: systeme.mac, ...SABLE_DOUX },
      { valeur: "nsp", titre: "Je ne sais pas", texte: "Nous choisirons selon vos usages", icone: systeme.nsp, ...ORANGE },
    ],
  },
  {
    cle: "usage",
    etiquette: "Usage",
    titre: "Vous souhaitez l'utiliser principalement pour…",
    aide: "Choisissez l'usage le plus exigeant : c'est lui qui décide de la puissance nécessaire.",
    choix: [
      { valeur: "gaming", titre: "Gaming", texte: "Jeux récents, carte graphique dédiée", icone: usage.gaming, ...ORANGE },
      { valeur: "maison", titre: "La maison, la famille", texte: "Internet, vidéos, appels, devoirs", icone: usage.maison, ...VERT },
      { valeur: "bureau", titre: "Bureau et études", texte: "Word, Excel, mails, visioconférence", icone: usage.bureau, ...SABLE },
      { valeur: "creation", titre: "Création de contenu", texte: "Photo, montage vidéo, graphisme", icone: usage.creation, ...SABLE_DOUX },
      { valeur: "donnees", titre: "Données lourdes", texte: "Gros tableaux, logiciels métier, programmation", icone: usage.donnees, ...ORANGE },
    ],
  },
  {
    cle: "budget",
    etiquette: "Budget",
    titre: "Quel est votre budget ?",
    aide: "Prix TTC. Un budget plus large n'est pas toujours nécessaire : un ordinateur moins cher qui suffit à votre usage compte comme adapté.",
    choix: [
      { valeur: "0-300", titre: "Moins de 300 000 FCFA", texte: "L'essentiel pour Internet et la bureautique", icone: budget["0-300"], ...VERT },
      { valeur: "300-600", titre: "300 000 à 600 000 FCFA", texte: "Le bon équilibre pour la plupart des usages", icone: budget["300-600"], ...SABLE },
      { valeur: "600-1000", titre: "600 000 à 1 000 000 FCFA", texte: "Puissant, confortable et durable", icone: budget["600-1000"], ...SABLE_DOUX },
      { valeur: "1000+", titre: "Plus de 1 000 000 FCFA", texte: "Haut de gamme, gaming et création", icone: budget["1000+"], ...ORANGE },
    ],
  },
  {
    cle: "mobilite",
    etiquette: "Mobilité",
    titre: "Vous le transportez souvent ?",
    aide: "Plus vous le transportez, plus le poids et l'autonomie de la batterie comptent.",
    choix: [
      { valeur: "quotidien", titre: "Tous les jours", texte: "Léger (1,5 kg au plus), longue autonomie", icone: mobilite.quotidien, ...ORANGE },
      { valeur: "parfois", titre: "De temps en temps", texte: "Un bon compromis : 2,2 kg au plus", icone: mobilite.parfois, ...SABLE },
      { valeur: "bureau", titre: "Il reste au bureau", texte: "Le poids ne compte pas, place à l'écran", icone: mobilite.bureau, ...VERT },
    ],
  },
];

export type ReponsesPartielles = Partial<ReponsesGuide>;

/**
 * Lit les réponses dans l'adresse (?etat=neuf&systeme=pc…). Une valeur inconnue
 * (lien ancien, adresse retouchée à la main) est simplement ignorée : la question
 * est reposée au lieu de provoquer une erreur 422 de l'API.
 */
export function lireReponses(params: Record<string, string | string[] | undefined>): ReponsesPartielles {
  const reponses: Record<string, string> = {};
  for (const q of QUESTIONS) {
    const valeur = params[q.cle];
    if (typeof valeur === "string" && q.choix.some((c) => c.valeur === valeur)) reponses[q.cle] = valeur;
  }
  return reponses as ReponsesPartielles;
}

/** Vrai quand les cinq questions ont une réponse : on peut afficher les résultats. */
export function estComplet(reponses: ReponsesPartielles): reponses is ReponsesGuide {
  return QUESTIONS.every((q) => reponses[q.cle] !== undefined);
}

/**
 * La question à afficher : celle demandée par ?etape= (bouton Précédent, pastille
 * « modifier ») si toutes les précédentes ont une réponse, sinon la première sans réponse.
 * Renvoie -1 quand tout est répondu (résultats).
 */
export function questionAffichee(reponses: ReponsesPartielles, etape?: string): number {
  const premiereVide = QUESTIONS.findIndex((q) => reponses[q.cle] === undefined);
  const demandee = QUESTIONS.findIndex((q) => q.cle === etape);
  if (demandee !== -1 && (premiereVide === -1 || demandee <= premiereVide)) return demandee;
  return premiereVide;
}

/** Adresse du guide avec ces réponses ; `etape` rouvre une question déjà répondue. */
export function lienGuide(reponses: ReponsesPartielles, etape?: keyof ReponsesGuide): string {
  const params = new URLSearchParams();
  for (const q of QUESTIONS) {
    const valeur = reponses[q.cle];
    if (valeur) params.set(q.cle, valeur);
  }
  if (etape) params.set("etape", etape);
  return `/votre-portable${params.size ? `?${params}` : ""}#guide`;
}

/** Le choix (titre, icône…) correspondant à une réponse. */
export function choixDe(cle: keyof ReponsesGuide, valeur: string): Choix | undefined {
  return QUESTIONS.find((q) => q.cle === cle)?.choix.find((c) => c.valeur === valeur);
}

// --- Libellés d'une fiche (fiche produit, back-office) ---------------------------

export const USAGES = QUESTIONS.find((q) => q.cle === "usage")!.choix as (Choix & { valeur: Usage })[];

export const LIBELLES_ETAT: Record<FichePortable["etat"], string> = { neuf: "Neuf", reconditionne: "Reconditionné" };
export const LIBELLES_SYSTEME: Record<FichePortable["systeme"], string> = { pc: "PC (Windows)", mac: "Mac (macOS)" };

/** « 1,4 kg » : la virgule française, sans zéro inutile. */
export function formatPoids(poids: string): string {
  return `${Number(poids).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} kg`;
}
