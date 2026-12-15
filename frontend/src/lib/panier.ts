/**
 * Panier (côté serveur uniquement), rangé dans un cookie.
 *
 * Pourquoi un cookie et pas la base de données ? Pas besoin de compte pour remplir
 * un panier, et rien à nettoyer quand un visiteur s'en va. Pourquoi pas
 * localStorage ? Le serveur ne le voit pas : la page panier ne pourrait pas
 * s'afficher (ni fonctionner sans JavaScript).
 *
 * Le cookie ne contient QUE des paires [id produit, quantité]. Jamais de prix :
 * le visiteur peut modifier ses cookies, donc l'API recalcule tout
 * (POST /api/panier/calcul) à partir du catalogue.
 */
import "server-only";
import { cookies } from "next/headers";
import { API_URL_SERVEUR, ErreurApi, messageErreur } from "@/lib/api";
import type { Calcul, Zone } from "@/lib/types";

const COOKIE_PANIER = "em2d_panier";
const DUREE_PANIER = 30 * 24 * 3600; // 30 jours
export const MAX_QUANTITE = 99;
const MAX_LIGNES = 30; // mêmes limites que l'API

export type LignePanier = { produit_id: number; quantite: number };

/** Lit le cookie en se méfiant de son contenu (il vient du navigateur). */
export async function lirePanier(): Promise<LignePanier[]> {
  const brut = (await cookies()).get(COOKIE_PANIER)?.value;
  if (!brut) return [];
  try {
    const donnees: unknown = JSON.parse(brut);
    if (!Array.isArray(donnees)) return [];
    return donnees
      .filter(
        (l): l is [number, number] =>
          Array.isArray(l) && Number.isInteger(l[0]) && l[0] > 0 && Number.isInteger(l[1]) && l[1] > 0,
      )
      .slice(0, MAX_LIGNES)
      .map(([produit_id, quantite]) => ({ produit_id, quantite: Math.min(quantite, MAX_QUANTITE) }));
  } catch {
    return []; // cookie illisible : panier vide plutôt qu'une erreur
  }
}

/** À appeler depuis une Server Action (seul endroit où l'on peut écrire un cookie). */
export async function ecrirePanier(lignes: LignePanier[]) {
  const magasin = await cookies();
  const utiles = lignes.filter((l) => l.quantite > 0).slice(0, MAX_LIGNES);
  if (utiles.length === 0) {
    magasin.delete(COOKIE_PANIER);
    return;
  }
  // Format compact [[12,2],[7,1]] : un cookie est limité à 4 Ko
  magasin.set(COOKIE_PANIER, JSON.stringify(utiles.map((l) => [l.produit_id, l.quantite])), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DUREE_PANIER,
  });
}

export async function viderPanier() {
  (await cookies()).delete(COOKIE_PANIER);
}

/** Prix et totaux à jour, calculés par l'API (jamais mis en cache : prix du moment). */
export async function calculerPanier(lignes: LignePanier[], zoneId?: number): Promise<Calcul> {
  const reponse = await fetch(`${API_URL_SERVEUR}/api/panier/calcul`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lignes, zone_id: zoneId ?? null }),
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (!reponse.ok) throw new ErreurApi(reponse.status, await messageErreur(reponse));
  return (await reponse.json()) as Calcul;
}

export async function lireZones(): Promise<Zone[]> {
  const reponse = await fetch(`${API_URL_SERVEUR}/api/zones-livraison`, {
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (!reponse.ok) throw new ErreurApi(reponse.status, await messageErreur(reponse));
  return (await reponse.json()) as Zone[];
}
