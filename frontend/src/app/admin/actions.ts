"use server";

/**
 * Server Actions du back-office.
 *
 * Chaque action passe par apiAdmin(), qui envoie le jeton de l'utilisateur :
 * c'est l'API qui vérifie la session et le rôle, à chaque appel. Next.js ne fait
 * que transmettre ; il ne décide jamais seul qu'un utilisateur a le droit d'agir.
 */
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { API_URL_SERVEUR, messageErreur, TAG_CATALOGUE } from "@/lib/api";
import { apiAdmin, effacerJetons, enregistrerJetons, enTeteAdresseVisiteur } from "@/lib/session";
import type { EtatFormulaire, ProduitAdmin } from "@/lib/types";

const texte = (f: FormData, cle: string) => String(f.get(cle) ?? "").trim();

// --- Session -------------------------------------------------------------------

export async function seConnecter(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  let reponse: Response;
  try {
    reponse = await fetch(`${API_URL_SERVEUR}/api/auth/connexion`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await enTeteAdresseVisiteur()) },
      body: JSON.stringify({ email: texte(f, "email"), mot_de_passe: String(f.get("mot_de_passe") ?? "") }),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    return { erreur: "Le service est indisponible. Réessayez dans quelques minutes." };
  }
  if (reponse.status === 429) return { erreur: "Trop de tentatives. Réessayez dans 15 minutes." };
  if (reponse.status === 422) return { erreur: "Saisissez une adresse e-mail valide." };
  if (!reponse.ok) return { erreur: "E-mail ou mot de passe incorrect." };
  await enregistrerJetons(await reponse.json());
  redirect("/admin"); // lance une exception spéciale : à appeler hors d'un try/catch
}

export async function seDeconnecter() {
  await effacerJetons();
  redirect("/admin/connexion");
}

// --- Produits --------------------------------------------------------------------

function donneesProduit(f: FormData) {
  const facultatif = (cle: string) => texte(f, cle) || null;
  return {
    nom: texte(f, "nom"),
    description: facultatif("description"),
    categorie_id: Number(f.get("categorie_id")),
    marque: facultatif("marque"),
    // Les montants restent du texte jusqu'à l'API (pas de conversion en nombre JavaScript)
    prix_achat_ref: texte(f, "prix_achat_ref").replace(/\s/g, "").replace(",", ".") || "0",
    prix_vente_ht: texte(f, "prix_vente_ht").replace(/\s/g, "").replace(",", "."),
    taux_tva: texte(f, "taux_tva").replace(",", ".") || "0",
    seuil_alerte: Number(texte(f, "seuil_alerte") || 5),
    publie: f.get("publie") === "on",
  };
}

export async function enregistrerProduit(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const id = texte(f, "id");
  const donnees = donneesProduit(f);
  const reponse = id
    ? await apiAdmin(`/api/admin/produits/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(donnees),
      })
    : await apiAdmin("/api/admin/produits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...donnees, reference: texte(f, "reference").toUpperCase() }),
      });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };

  const produit = (await reponse.json()) as ProduitAdmin;
  // La boutique met le catalogue en cache : on l'invalide pour que le changement
  // soit visible tout de suite (« lire ce que l'on vient d'écrire »).
  updateTag(TAG_CATALOGUE);
  if (!id) redirect(`/admin/produits/${produit.id}`);
  return { succes: "Produit enregistré." };
}

export async function archiverProduit(f: FormData) {
  await apiAdmin(`/api/admin/produits/${texte(f, "id")}/archiver`, { method: "POST" });
  updateTag(TAG_CATALOGUE);
}

export async function ajouterImage(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const fichier = f.get("fichier");
  if (!(fichier instanceof File) || fichier.size === 0) return { erreur: "Choisissez une image." };
  const envoi = new FormData();
  envoi.set("fichier", fichier);
  envoi.set("texte_alternatif", texte(f, "texte_alternatif"));
  // Pas de Content-Type : fetch le calcule lui-même pour un FormData (multipart)
  const reponse = await apiAdmin(`/api/admin/produits/${texte(f, "id")}/images`, { method: "POST", body: envoi });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  updateTag(TAG_CATALOGUE);
  return { succes: "Photo ajoutée." };
}

export async function supprimerImage(f: FormData) {
  await apiAdmin(`/api/admin/produits/${texte(f, "id")}/images/${texte(f, "image_id")}`, { method: "DELETE" });
  updateTag(TAG_CATALOGUE);
}

// --- Messages de contact ------------------------------------------------------------

export async function changerStatutDemande(f: FormData) {
  await apiAdmin(`/api/admin/demandes-contact/${texte(f, "id")}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ statut: texte(f, "statut") }),
  });
  refresh(); // réaffiche la page avec le nouveau statut (données non mises en cache)
}

// --- Utilisateurs ---------------------------------------------------------------------

export async function creerUtilisateur(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const reponse = await apiAdmin("/api/admin/utilisateurs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: texte(f, "email"),
      nom_complet: texte(f, "nom_complet"),
      mot_de_passe: String(f.get("mot_de_passe") ?? ""),
      role: texte(f, "role"),
    }),
  });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  refresh();
  return { succes: "Compte créé. Transmettez le mot de passe à la personne de vive voix, jamais par e-mail." };
}

export async function basculerUtilisateur(f: FormData) {
  await apiAdmin(`/api/admin/utilisateurs/${texte(f, "id")}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ actif: texte(f, "actif") === "true" }),
  });
  refresh();
}

// --- Commandes et livraison (étape 2) ---------------------------------------------------

export async function changerStatutCommande(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const reponse = await apiAdmin(`/api/admin/commandes/${texte(f, "id")}/statut`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ statut: texte(f, "statut") }),
  });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  refresh();
  return { succes: "Statut mis à jour." };
}

function donneesZone(f: FormData) {
  const montant = (cle: string) => texte(f, cle).replace(/\s/g, "").replace(",", ".");
  return {
    nom: texte(f, "nom"),
    frais: montant("frais") || "0",
    seuil_gratuite: montant("seuil_gratuite") || null,
    delai_jours: Number(texte(f, "delai_jours") || 1),
    actif: f.get("actif") === "on",
  };
}

export async function enregistrerZone(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const id = texte(f, "id");
  const donnees = donneesZone(f);
  const reponse = id
    ? await apiAdmin(`/api/admin/zones-livraison/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        // Seuil vidé = « plus de livraison offerte » : il faut le dire explicitement à l'API
        body: JSON.stringify({ ...donnees, supprimer_seuil: donnees.seuil_gratuite === null }),
      })
    : await apiAdmin("/api/admin/zones-livraison", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(donnees),
      });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  refresh();
  return { succes: id ? "Zone mise à jour." : "Zone créée." };
}

// --- Paiements et factures (étape 3) ----------------------------------------------

/** "52 000" ou "52000,00" -> "52000.00" : l'API reçoit un nombre propre, en texte. */
const montant = (f: FormData, cle: string) => texte(f, cle).replace(/[\s ]/g, "").replace(",", ".");

export async function enregistrerPaiement(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const reponse = await apiAdmin(`/api/admin/commandes/${texte(f, "commande_id")}/paiements`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      moyen: texte(f, "moyen"),
      montant: montant(f, "montant"),
      reference_externe: texte(f, "reference_externe") || null,
      note: texte(f, "note") || null,
    }),
  });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  refresh();
  return { succes: "Paiement enregistré." };
}

export async function rembourserPaiement(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const reponse = await apiAdmin(`/api/admin/paiements/${texte(f, "paiement_id")}/remboursement`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ motif: texte(f, "motif") }),
  });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  refresh();
  return { succes: "Remboursement enregistré." };
}

export async function emettreAvoir(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const reponse = await apiAdmin(`/api/admin/factures/${texte(f, "facture_id")}/avoir`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ motif: texte(f, "motif") }),
  });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  const avoir = (await reponse.json()) as { numero: string };
  refresh();
  return { succes: `Avoir ${avoir.numero} émis.` };
}

export async function emettreFacturesEnAttente(): Promise<EtatFormulaire> {
  const reponse = await apiAdmin("/api/admin/factures/emettre-en-attente", { method: "POST" });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  const { emises } = (await reponse.json()) as { emises: number };
  refresh();
  return { succes: emises === 0 ? "Aucune facture en attente." : `${emises} facture(s) émise(s).` };
}
