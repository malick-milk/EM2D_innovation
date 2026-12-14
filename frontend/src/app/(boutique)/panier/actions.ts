"use server";

/**
 * Actions du panier. Elles ne font qu'écrire le cookie (ids et quantités) :
 * les prix sont recalculés par l'API à chaque affichage.
 */
import { refresh } from "next/cache";
import { lirePanier, ecrirePanier, MAX_QUANTITE } from "@/lib/panier";
import type { EtatFormulaire } from "@/lib/types";

function entier(valeur: FormDataEntryValue | null, defaut: number): number {
  const n = Number(valeur);
  return Number.isInteger(n) ? n : defaut;
}

export async function ajouterAuPanier(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const produitId = entier(f.get("produit_id"), 0);
  const quantite = Math.min(Math.max(entier(f.get("quantite"), 1), 1), MAX_QUANTITE);
  if (produitId <= 0) return { erreur: "Produit inconnu." };

  const lignes = await lirePanier();
  const existante = lignes.find((l) => l.produit_id === produitId);
  if (existante) existante.quantite = Math.min(existante.quantite + quantite, MAX_QUANTITE);
  else lignes.push({ produit_id: produitId, quantite });
  if (lignes.length > 30) return { erreur: "Votre panier est plein (30 produits différents au maximum)." };

  await ecrirePanier(lignes);
  refresh(); // met à jour le compteur du panier dans l'en-tête
  return { succes: quantite > 1 ? `${quantite} articles ajoutés au panier.` : "Ajouté au panier." };
}

/** Changer la quantité d'une ligne (0 = retirer). */
export async function modifierQuantite(f: FormData) {
  const produitId = entier(f.get("produit_id"), 0);
  const quantite = Math.min(Math.max(entier(f.get("quantite"), 0), 0), MAX_QUANTITE);
  const lignes = (await lirePanier()).map((l) => (l.produit_id === produitId ? { ...l, quantite } : l));
  await ecrirePanier(lignes);
  refresh();
}

/** Retirer les produits qui ne sont plus en vente (signalés par l'API). */
export async function retirerProduits(f: FormData) {
  const ids = new Set(f.getAll("produit_id").map((v) => Number(v)));
  await ecrirePanier((await lirePanier()).filter((l) => !ids.has(l.produit_id)));
  refresh();
}
