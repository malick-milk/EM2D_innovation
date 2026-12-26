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
import { fetchApi, libererCorps, messageErreur, TAG_CATALOGUE } from "@/lib/api";
import { cookies } from "next/headers";
import { apiAdmin, apiAdminAction, COOKIE_ETAPE, enregistrerJetons, enTeteAdresseVisiteur, fermerSession, suiteConnexion } from "@/lib/session";
import type { EtatFormulaire, ProduitAdmin } from "@/lib/types";

const texte = (f: FormData, cle: string) => String(f.get(cle) ?? "").trim();

// --- Session -------------------------------------------------------------------

export async function seConnecter(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  let reponse: Response;
  try {
    reponse = await fetchApi(`/api/auth/connexion`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await enTeteAdresseVisiteur()) },
      body: JSON.stringify({ email: texte(f, "email"), mot_de_passe: String(f.get("mot_de_passe") ?? "") }),
    });
  } catch (erreur) {
    console.warn("Connexion de l'équipe impossible :", erreur instanceof Error ? erreur.message : erreur);
    return { erreur: "Le service est indisponible. Réessayez dans quelques minutes." };
  }
  if (!reponse.ok) {
    await libererCorps(reponse); // notre propre message : le corps ne sera pas lu (D-035)
    if (reponse.status === 429) return { erreur: "Trop de tentatives. Réessayez dans 15 minutes." };
    if (reponse.status === 422) return { erreur: "Saisissez une adresse e-mail valide." };
    return { erreur: "E-mail ou mot de passe incorrect." };
  }
  // Avec la double authentification, on passe d'abord par la page du code (D-034)
  redirect(await suiteConnexion(await reponse.json(), "/admin")); // exception spéciale : hors d'un try/catch
}

/** 2e étape de la connexion : le code de l'application, ou un code de secours (D-034). */
export async function verifierCode(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const magasin = await cookies();
  const etape = magasin.get(COOKIE_ETAPE)?.value;
  if (!etape) redirect("/admin/connexion");
  let reponse: Response;
  try {
    reponse = await fetchApi(`/api/auth/connexion/code`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await enTeteAdresseVisiteur()) },
      body: JSON.stringify({ jeton_etape: etape, code: texte(f, "code") }),
    });
  } catch (erreur) {
    console.warn("Connexion de l'équipe impossible :", erreur instanceof Error ? erreur.message : erreur);
    return { erreur: "Le service est indisponible. Réessayez dans quelques minutes." };
  }
  if (reponse.status === 429 || reponse.status === 422) {
    await libererCorps(reponse);
    return {
      erreur: reponse.status === 429
        ? "Trop d'essais. Réessayez dans 15 minutes."
        : "Saisissez les 6 chiffres affichés par l'application, ou un code de secours.",
    };
  }
  if (!reponse.ok) {
    const message = await messageErreur(reponse); // lit (donc ferme) le corps
    if (message.startsWith("Étape expirée")) {
      magasin.delete(COOKIE_ETAPE);
      redirect("/admin/connexion");
    }
    return { erreur: "Code incorrect. Vérifiez que l'heure de votre téléphone est juste." };
  }
  magasin.delete(COOKIE_ETAPE);
  await enregistrerJetons(await reponse.json());
  redirect("/admin");
}

export async function seDeconnecter() {
  await fermerSession();
  redirect("/admin/connexion");
}

/** Ferme les sessions de TOUS les appareils du compte (D-032). */
export async function seDeconnecterPartout() {
  await fermerSession(true);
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
    fiche_portable: fichePortable(f),
  };
}

/**
 * Fiche du guide « Votre portable » (D-039). Case décochée : null, que l'API lit
 * comme « pas de fiche » (et supprime celle qui existait).
 */
function fichePortable(f: FormData) {
  if (f.get("portable") !== "on") return null;
  const poids = texte(f, "poids_kg").replace(",", ".");
  const autonomie = texte(f, "autonomie_h");
  return {
    etat: texte(f, "etat"),
    systeme: texte(f, "systeme"),
    usages: f.getAll("usages").map(String), // plusieurs cases du même nom : getAll
    poids_kg: poids || null,
    autonomie_h: autonomie ? Number(autonomie) : null,
  };
}

/** Message clair AVANT l'appel à l'API, plutôt que l'erreur 422 en anglais de Pydantic. */
function erreurFichePortable(fiche: ReturnType<typeof fichePortable>): string | undefined {
  if (!fiche) return undefined;
  if (!fiche.etat || !fiche.systeme) return "Fiche portable : choisissez l'état et le système.";
  if (fiche.usages.length === 0) return "Fiche portable : cochez au moins un usage.";
  if (fiche.poids_kg && !(Number(fiche.poids_kg) > 0 && Number(fiche.poids_kg) < 100))
    return "Fiche portable : le poids doit être un nombre de kilos, par exemple 1,4.";
  return undefined;
}

export async function enregistrerProduit(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const id = texte(f, "id");
  const donnees = donneesProduit(f);
  const erreur = erreurFichePortable(donnees.fiche_portable);
  if (erreur) return { erreur };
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
  await apiAdminAction(`/api/admin/produits/${texte(f, "id")}/archiver`, { method: "POST" });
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
  await libererCorps(reponse); // succès : le corps ne nous apprend rien de plus (D-035)
  updateTag(TAG_CATALOGUE);
  return { succes: "Photo ajoutée." };
}

export async function supprimerImage(f: FormData) {
  await apiAdminAction(`/api/admin/produits/${texte(f, "id")}/images/${texte(f, "image_id")}`, { method: "DELETE" });
  updateTag(TAG_CATALOGUE);
}

// --- Messages de contact ------------------------------------------------------------

export async function changerStatutDemande(f: FormData) {
  await apiAdminAction(`/api/admin/demandes-contact/${texte(f, "id")}`, {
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
  await libererCorps(reponse); // succès : le corps ne nous apprend rien de plus (D-035)
  refresh();
  return { succes: "Compte créé. Transmettez le mot de passe à la personne de vive voix, jamais par e-mail." };
}

export async function basculerUtilisateur(f: FormData) {
  await apiAdminAction(`/api/admin/utilisateurs/${texte(f, "id")}`, {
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
  await libererCorps(reponse); // succès : le corps ne nous apprend rien de plus (D-035)
  // Confirmer ou annuler fait bouger le stock : la boutique doit le voir (D-022)
  updateTag(TAG_CATALOGUE);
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
  await libererCorps(reponse); // succès : le corps ne nous apprend rien de plus (D-035)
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
  await libererCorps(reponse); // succès : le corps ne nous apprend rien de plus (D-035)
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
  await libererCorps(reponse); // succès : le corps ne nous apprend rien de plus (D-035)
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

// --- Achats et stock (étape 4) ---------------------------------------------------

const json = (corps: unknown): RequestInit => ({
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(corps),
});

/** Champs répétés d'un formulaire de lignes (produit_id[], quantite[]…), lus ensemble. */
function lignes(f: FormData, ...cles: string[]): Record<string, string>[] {
  const colonnes = cles.map((cle) => f.getAll(cle).map((v) => String(v).trim()));
  return colonnes[0].map((_, i) => Object.fromEntries(cles.map((cle, j) => [cle, colonnes[j][i] ?? ""])));
}

const nettoyerMontant = (v: string) => v.replace(/[\s\u202f]/g, "").replace(",", ".");

export async function enregistrerFournisseur(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const id = texte(f, "id");
  const facultatif = (cle: string) => texte(f, cle) || null;
  const donnees = {
    nom: texte(f, "nom"),
    contact: facultatif("contact"),
    telephone: facultatif("telephone"),
    email: facultatif("email"),
    adresse: facultatif("adresse"),
    pays: texte(f, "pays") || "Sénégal",
    delai_moyen_jours: texte(f, "delai_moyen_jours") ? Number(texte(f, "delai_moyen_jours")) : null,
    notes: facultatif("notes"),
    actif: id ? f.get("actif") === "on" : true,
  };
  const reponse = await apiAdmin(id ? `/api/admin/fournisseurs/${id}` : "/api/admin/fournisseurs", {
    method: id ? "PUT" : "POST",
    ...json(donnees),
  });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  await libererCorps(reponse); // succès : le corps ne nous apprend rien de plus (D-035)
  refresh();
  return { succes: id ? "Fournisseur mis à jour." : "Fournisseur ajouté." };
}

export async function definirTarif(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const reponse = await apiAdmin(`/api/admin/produits/${texte(f, "produit_id")}/tarifs`, {
    method: "PUT",
    ...json({
      fournisseur_id: Number(texte(f, "fournisseur_id")),
      prix_achat: nettoyerMontant(texte(f, "prix_achat")),
      reference_fournisseur: texte(f, "reference_fournisseur") || null,
      fournisseur_principal: f.get("fournisseur_principal") === "on",
    }),
  });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  await libererCorps(reponse); // succès : le corps ne nous apprend rien de plus (D-035)
  refresh();
  return { succes: "Prix d'achat enregistré." };
}

export async function retirerTarif(f: FormData) {
  await apiAdminAction(`/api/admin/produits/${texte(f, "produit_id")}/tarifs/${texte(f, "fournisseur_id")}`, {
    method: "DELETE",
  });
  refresh();
}

export async function creerBon(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const contenu = lignes(f, "produit_id", "quantite", "prix")
    .filter((l) => l.produit_id && Number(l.quantite) > 0)
    .map((l) => ({
      produit_id: Number(l.produit_id),
      quantite: Number(l.quantite),
      prix_achat_unitaire: l.prix ? nettoyerMontant(l.prix) : null,
    }));
  if (contenu.length === 0) return { erreur: "Ajoutez au moins un produit avec une quantité." };
  const reponse = await apiAdmin("/api/admin/bons-commande", {
    method: "POST",
    ...json({
      fournisseur_id: Number(texte(f, "fournisseur_id")),
      lignes: contenu,
      date_livraison_prevue: texte(f, "date_livraison_prevue") || null,
      notes: texte(f, "notes") || null,
    }),
  });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  const bon = (await reponse.json()) as { id: number };
  redirect(`/admin/achats/${bon.id}`);
}

export async function actionBon(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const action = texte(f, "action") === "annuler" ? "annuler" : "envoyer";
  const reponse = await apiAdmin(`/api/admin/bons-commande/${texte(f, "id")}/${action}`, { method: "POST" });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  await libererCorps(reponse); // succès : le corps ne nous apprend rien de plus (D-035)
  refresh();
  return { succes: action === "envoyer" ? "Bon marqué comme envoyé au fournisseur." : "Bon annulé." };
}

export async function receptionnerBon(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const recues = lignes(f, "ligne_id", "quantite")
    .map((l) => ({ ligne_id: Number(l.ligne_id), quantite: Number(l.quantite || 0) }))
    .filter((l) => l.quantite > 0);
  if (recues.length === 0) return { erreur: "Indiquez au moins une quantité reçue." };
  const reponse = await apiAdmin(`/api/admin/bons-commande/${texte(f, "id")}/reception`, {
    method: "POST",
    ...json({ lignes: recues }),
  });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  await libererCorps(reponse); // succès : le corps ne nous apprend rien de plus (D-035)
  updateTag(TAG_CATALOGUE); // le stock a bougé : la disponibilité affichée aussi
  refresh();
  const total = recues.reduce((s, l) => s + l.quantite, 0);
  return { succes: `${total} article${total > 1 ? "s" : ""} entré${total > 1 ? "s" : ""} en stock.` };
}

export async function enregistrerMouvement(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const reponse = await apiAdmin(`/api/admin/produits/${texte(f, "produit_id")}/mouvements`, {
    method: "POST",
    ...json({
      type: texte(f, "type"),
      quantite: Number(texte(f, "quantite")),
      motif: texte(f, "motif"),
      cout_unitaire: texte(f, "cout_unitaire") ? nettoyerMontant(texte(f, "cout_unitaire")) : null,
    }),
  });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  const mouvement = (await reponse.json()) as { stock_apres: number };
  updateTag(TAG_CATALOGUE);
  refresh();
  return { succes: `Mouvement enregistré. Stock : ${mouvement.stock_apres}.` };
}

export async function saisirInventaireInitial(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const contenu = lignes(f, "produit_id", "quantite", "cout")
    .filter((l) => Number(l.quantite) > 0)
    .map((l) => ({
      produit_id: Number(l.produit_id),
      quantite: Number(l.quantite),
      cout_unitaire: l.cout ? nettoyerMontant(l.cout) : null,
    }));
  if (contenu.length === 0) return { erreur: "Saisissez au moins une quantité." };
  const reponse = await apiAdmin("/api/admin/stock/inventaire-initial", { method: "POST", ...json({ lignes: contenu }) });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  await libererCorps(reponse); // succès : le corps ne nous apprend rien de plus (D-035)
  updateTag(TAG_CATALOGUE);
  refresh();
  return { succes: `Stock initial saisi pour ${contenu.length} produit${contenu.length > 1 ? "s" : ""}.` };
}

export async function creerVenteInterne(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const contenu = lignes(f, "produit_id", "quantite")
    .filter((l) => l.produit_id && Number(l.quantite) > 0)
    .map((l) => ({ produit_id: Number(l.produit_id), quantite: Number(l.quantite) }));
  if (contenu.length === 0) return { erreur: "Ajoutez au moins un produit." };
  const zone = texte(f, "zone_id");
  const reponse = await apiAdmin("/api/admin/commandes", {
    method: "POST",
    ...json({
      lignes: contenu,
      coordonnees: {
        nom: texte(f, "nom"),
        telephone: texte(f, "telephone"),
        email: texte(f, "email") || null,
        adresse: texte(f, "adresse") || null,
        ville: texte(f, "ville") || null,
      },
      zone_id: zone ? Number(zone) : null,
      notes: texte(f, "notes") || null,
      // Retrait au magasin seulement : une vente à livrer suit le cycle normal
      remise_immediate: !zone && f.get("remise_immediate") === "on",
    }),
  });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  const commande = (await reponse.json()) as { id: number };
  updateTag(TAG_CATALOGUE);
  redirect(`/admin/commandes/${commande.id}`);
}
