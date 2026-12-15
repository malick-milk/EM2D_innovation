/**
 * Types des réponses de l'API. Ils reprennent les schémas Pydantic du backend
 * (backend/app/modules/<module>/schemas.py) : si l'un change, l'autre aussi.
 *
 * Les montants arrivent en TEXTE ("65000.00") : un nombre JavaScript ne
 * représente pas exactement toutes les décimales (0.1 + 0.2 = 0.30000000000000004).
 */

export type Categorie = { id: number; nom: string; slug: string; parent_id: number | null };

export type Image = { id: number; url: string; texte_alternatif: string };

export type ProduitResume = {
  id: number;
  reference: string;
  nom: string;
  slug: string;
  marque: string | null;
  categorie: Categorie;
  prix_vente_ht: string;
  taux_tva: string;
  prix_ttc: string;
  image: Image | null;
  /** Étape 4 (D-022) : jamais la quantité exacte, sauf « plus que N » (N ≤ 3). */
  disponibilite: Disponibilite;
  stock_restant: number | null;
};

export type Disponibilite = "en_stock" | "stock_limite" | "rupture";

export type ProduitDetail = ProduitResume & { description: string | null; images: Image[] };

export type ProduitAdmin = ProduitDetail & {
  prix_achat_ref: string;
  marge_ht: string;
  stock_actuel: number;
  seuil_alerte: number;
  publie: boolean;
  actif: boolean;
};

export type Page<T> = { elements: T[]; total: number; page: number; taille: number };

export type Role = "administrateur" | "gestionnaire" | "comptable" | "client";

export type Utilisateur = {
  id: number;
  email: string;
  nom_complet: string;
  role: Role;
  actif: boolean;
  derniere_connexion: string | null;
};

export type DemandeContact = {
  id: number;
  nom: string;
  email: string | null;
  telephone: string | null;
  sujet: "produit" | "commande" | "entreprise" | "autre";
  message: string;
  statut: "nouvelle" | "traitee" | "archivee";
  traitee_le: string | null;
  cree_le: string;
};

/** Ce que renvoie une Server Action à son formulaire (useActionState). */
export type EtatFormulaire = {
  erreur?: string;
  succes?: string;
  champs?: Record<string, string>; // erreurs par champ
};

// --- Étape 2 : panier, commandes, clients -----------------------------------------

export type Zone = {
  id: number;
  nom: string;
  frais: string;
  seuil_gratuite: string | null;
  delai_jours: number;
  actif: boolean;
};

export type LigneCalculee = {
  produit_id: number;
  reference: string;
  nom: string;
  slug: string;
  image: Image | null;
  quantite: number;
  prix_unitaire_ht: string;
  taux_tva: string;
  prix_unitaire_ttc: string;
  total_ht: string;
  total_tva: string;
  total_ttc: string;
  /** Renseigné seulement si la quantité demandée dépasse le stock (0 = rupture). */
  quantite_max: number | null;
};

export type Calcul = {
  lignes: LigneCalculee[];
  retires: number[];
  stock_insuffisant: number[];
  nombre_articles: number;
  sous_total_ht: string;
  total_tva: string;
  sous_total_ttc: string;
  zone: Zone | null;
  frais_livraison: string | null;
  total_ttc: string;
};

export type StatutCommande = "en_attente" | "confirmee" | "preparee" | "expediee" | "livree" | "annulee";

export type LigneCommande = {
  produit_id: number;
  libelle: string;
  quantite: number;
  prix_unitaire_ht: string;
  taux_tva: string;
  total_ht: string;
  total_ttc: string;
};

export type CommandeResume = {
  id: number;
  numero: string;
  statut: StatutCommande;
  statut_paiement: "non_paye" | "partiel" | "paye" | "rembourse";
  client_id: number;
  client_nom: string;
  nombre_articles: number;
  total_ttc: string;
  cree_le: string;
};

export type CommandeDetail = CommandeResume & {
  jeton_suivi: string;
  canal: "site" | "interne";
  lignes: LigneCommande[];
  sous_total_ht: string;
  total_tva: string;
  frais_livraison: string;
  zone_livraison: string | null;
  delai_jours: number | null;
  nom_livraison: string;
  telephone_livraison: string;
  adresse_livraison: string | null;
  notes: string | null;
  confirmee_le: string | null;
  statuts_suivants: StatutCommande[];
  montant_paye: string;
  reste_a_payer: string;
};

// --- Étape 3 : paiements et factures ---------------------------------------------

export type MoyenPaiement = "especes_livraison" | "wave" | "orange_money" | "virement" | "cheque" | "carte";

export type Paiement = {
  id: number;
  moyen: MoyenPaiement;
  montant: string;
  statut: "en_attente" | "reussi" | "echoue" | "rembourse";
  reference_externe: string | null;
  recu_le: string | null;
  note: string | null;
};

export type Facture = {
  id: number;
  numero: string;
  type_facture: "facture" | "avoir";
  commande_id: number;
  commande_numero: string;
  client_id: number;
  client_nom: string;
  date_emission: string; // "2026-12-15"
  total_ttc: string;
  facture_origine_numero: string | null;
  avoir_numero: string | null;
};

export type AFacturer = {
  facturation_active: boolean;
  commandes: { id: number; numero: string; client_nom: string; total_ttc: string; modifie_le: string }[];
};

export type CommandeAdmin = CommandeDetail & {
  client_email: string | null;
  client_telephone: string | null;
  marge_ht: string | null;
  paiements: Paiement[];
};

export type Suivi = {
  numero: string;
  statut: StatutCommande;
  cree_le: string;
  confirmee_le: string | null;
  lignes: LigneCommande[];
  sous_total_ht: string;
  total_tva: string;
  frais_livraison: string;
  total_ttc: string;
  zone_livraison: string | null;
  delai_jours: number | null;
};

export type Client = {
  id: number;
  type_client: "particulier" | "entreprise";
  nom: string;
  raison_sociale: string | null;
  ninea: string | null;
  email: string | null;
  telephone: string | null;
  adresse: string | null;
  ville: string | null;
  consentement_marketing: boolean;
  a_un_compte: boolean;
  nombre_commandes: number;
  cree_le: string;
};

// --- Étape 4 : achats et stock ------------------------------------------------------

export type Fournisseur = {
  id: number;
  nom: string;
  contact: string | null;
  telephone: string | null;
  email: string | null;
  adresse: string | null;
  pays: string;
  delai_moyen_jours: number | null;
  notes: string | null;
  actif: boolean;
};

export type Tarif = {
  produit_id: number;
  produit_reference: string;
  produit_nom: string;
  fournisseur_id: number;
  fournisseur_nom: string;
  prix_achat: string;
  reference_fournisseur: string | null;
  delai_jours: number | null;
  fournisseur_principal: boolean;
};

export type StatutBon = "brouillon" | "envoye" | "partiellement_recu" | "recu" | "annule";

export type BonResume = {
  id: number;
  numero: string;
  fournisseur_id: number;
  fournisseur_nom: string;
  statut: StatutBon;
  date_commande: string | null;
  date_livraison_prevue: string | null;
  total_ht: string;
  cree_le: string;
};

export type LigneBon = {
  id: number;
  produit_id: number;
  produit_reference: string;
  produit_nom: string;
  quantite_commandee: number;
  quantite_recue: number;
  prix_achat_unitaire: string;
  total_ht: string;
  reste_a_recevoir: number;
};

export type BonDetail = BonResume & { notes: string | null; lignes: LigneBon[] };

export type TypeMouvement =
  | "stock_initial"
  | "entree_achat"
  | "sortie_vente"
  | "annulation_vente"
  | "ajustement"
  | "retour_client"
  | "retour_fournisseur";

export type Mouvement = {
  id: number;
  produit_id: number;
  type: TypeMouvement;
  quantite: number;
  stock_apres: number;
  cout_unitaire: string | null;
  motif: string;
  auteur_nom: string | null;
  commande_numero: string | null;
  bon_numero: string | null;
  cree_le: string;
};

export type AlerteStock = {
  id: number;
  reference: string;
  nom: string;
  stock_actuel: number;
  seuil_alerte: number;
  niveau: "rupture" | "stock_bas";
  en_commande: number;
};

export type ProduitStock = {
  id: number;
  reference: string;
  nom: string;
  stock_actuel: number;
  seuil_alerte: number;
  prix_achat_ref: string;
  a_des_mouvements: boolean;
  valeur_stock: string;
};

export type ResumeStock = { valeur: string; ruptures: number; stock_bas: number; bons_en_cours: number };
