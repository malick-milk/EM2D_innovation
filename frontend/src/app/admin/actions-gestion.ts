"use server";

/**
 * Server Actions de l'étape 5 : devis, dépenses, revenus divers.
 *
 * Même principe que actions.ts : Next.js transmet, l'API décide (rôle, règles
 * métier, journal d'audit). Séparées dans leur fichier pour rester lisibles.
 */
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { libererCorps, messageErreur, TAG_CATALOGUE } from "@/lib/api";
import { apiAdmin, apiAdminAction } from "@/lib/session";
import type { EtatFormulaire } from "@/lib/types";

const texte = (f: FormData, cle: string) => String(f.get(cle) ?? "").trim();
const facultatif = (f: FormData, cle: string) => texte(f, cle) || null;
/** "65 000,50" -> "65000.50" : l'API attend un nombre au format anglais. */
const montant = (v: string) => v.replace(/[\s\u202f]/g, "").replace(",", ".");
const json = (donnees: unknown) => ({
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(donnees),
});

/** Champs répétés (produit_id[], quantite[]…) relus ligne par ligne. */
function lignes(f: FormData, ...cles: string[]): Record<string, string>[] {
  const colonnes = cles.map((cle) => f.getAll(cle).map((v) => String(v).trim()));
  return colonnes[0].map((_, i) => Object.fromEntries(cles.map((cle, j) => [cle, colonnes[j][i] ?? ""])));
}

// --- Devis ---------------------------------------------------------------------------

export async function enregistrerDevis(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const contenu = lignes(f, "produit_id", "quantite", "prix", "remise")
    .filter((l) => l.produit_id && Number(l.quantite) > 0)
    .map((l) => ({
      produit_id: Number(l.produit_id),
      quantite: Number(l.quantite),
      prix_unitaire_ht: l.prix ? montant(l.prix) : null, // vide : prix du catalogue
      remise_pct: l.remise ? montant(l.remise) : "0",
    }));
  if (contenu.length === 0) return { erreur: "Ajoutez au moins un produit avec une quantité." };

  const id = texte(f, "id");
  const client = texte(f, "client_id");
  const donnees = {
    lignes: contenu,
    // Fiche client existante OU coordonnées : jamais les deux (l'API le vérifie aussi)
    client_id: client ? Number(client) : null,
    coordonnees: client
      ? null
      : {
          nom: texte(f, "nom"),
          telephone: texte(f, "telephone"),
          email: facultatif(f, "email"),
          adresse: facultatif(f, "adresse"),
          ville: facultatif(f, "ville"),
        },
    valide_jusqu_au: facultatif(f, "valide_jusqu_au"),
    notes: facultatif(f, "notes"),
  };
  const reponse = await apiAdmin(id ? `/api/admin/devis/${id}` : "/api/admin/devis", {
    method: id ? "PUT" : "POST",
    ...json(donnees),
  });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  const devis = (await reponse.json()) as { id: number };
  redirect(`/admin/devis/${devis.id}`);
}

export async function actionDevis(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const action = texte(f, "action") === "refuser" ? "refuser" : "envoyer";
  const reponse = await apiAdmin(`/api/admin/devis/${texte(f, "id")}/${action}`, { method: "POST" });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  await libererCorps(reponse); // succès : le corps ne nous apprend rien de plus (D-035)
  refresh();
  return { succes: action === "envoyer" ? "Devis marqué comme envoyé au client." : "Devis marqué comme refusé." };
}

export async function accepterDevis(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const zone = texte(f, "zone_id");
  const reponse = await apiAdmin(`/api/admin/devis/${texte(f, "id")}/accepter`, {
    method: "POST",
    ...json({ zone_id: zone ? Number(zone) : null, adresse: facultatif(f, "adresse") }),
  });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  const devis = (await reponse.json()) as { commande_id: number };
  updateTag(TAG_CATALOGUE);
  // La commande existe (en attente) : on y va pour la confirmer et suivre le paiement
  redirect(`/admin/commandes/${devis.commande_id}`);
}

// --- Dépenses ------------------------------------------------------------------------

/** Envoie le fichier choisi (s'il y en a un) comme pièce justificative de la dépense. */
async function envoyerPiece(id: number | string, f: FormData): Promise<string | null> {
  const fichier = f.get("piece");
  if (!(fichier instanceof File) || fichier.size === 0) return null;
  const envoi = new FormData();
  envoi.set("fichier", fichier);
  const reponse = await apiAdmin(`/api/admin/depenses/${id}/piece`, { method: "POST", body: envoi });
  if (!reponse.ok) return await messageErreur(reponse);
  await libererCorps(reponse); // succès : le corps ne nous apprend rien de plus (D-035)
  return null;
}

export async function enregistrerDepense(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const id = texte(f, "id");
  const fournisseur = texte(f, "fournisseur_id");
  const bon = texte(f, "bon_commande_id");
  const reponse = await apiAdmin(id ? `/api/admin/depenses/${id}` : "/api/admin/depenses", {
    method: id ? "PUT" : "POST",
    ...json({
      categorie_id: Number(texte(f, "categorie_id")),
      libelle: texte(f, "libelle"),
      montant: montant(texte(f, "montant")),
      date_depense: texte(f, "date_depense"),
      fournisseur_id: fournisseur ? Number(fournisseur) : null,
      bon_commande_id: bon ? Number(bon) : null,
      moyen_paiement: facultatif(f, "moyen_paiement"),
    }),
  });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  const depense = (await reponse.json()) as { id: number };
  // Deux appels : la dépense (JSON) puis le fichier (multipart). Si le fichier est
  // refusé, la dépense reste enregistrée et on le dit clairement.
  const refus = await envoyerPiece(depense.id, f);
  refresh();
  if (refus) return { erreur: `Dépense enregistrée, mais la pièce a été refusée : ${refus}` };
  return { succes: id ? "Dépense mise à jour." : "Dépense enregistrée." };
}

export async function supprimerDepense(f: FormData) {
  await apiAdminAction(`/api/admin/depenses/${texte(f, "id")}`, { method: "DELETE" });
  redirect("/admin/depenses");
}

// --- Revenus divers ------------------------------------------------------------------

export async function enregistrerRevenu(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const id = texte(f, "id");
  const reponse = await apiAdmin(id ? `/api/admin/revenus/${id}` : "/api/admin/revenus", {
    method: id ? "PUT" : "POST",
    ...json({
      libelle: texte(f, "libelle"),
      nature: texte(f, "nature"),
      montant: montant(texte(f, "montant")),
      date_revenu: texte(f, "date_revenu"),
    }),
  });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  await libererCorps(reponse); // succès : le corps ne nous apprend rien de plus (D-035)
  refresh();
  return { succes: id ? "Revenu mis à jour." : "Revenu enregistré." };
}

export async function supprimerRevenu(f: FormData) {
  await apiAdminAction(`/api/admin/revenus/${texte(f, "id")}`, { method: "DELETE" });
  refresh();
}
