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
};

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
};

export type Calcul = {
  lignes: LigneCalculee[];
  retires: number[];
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
};

export type CommandeAdmin = CommandeDetail & {
  client_email: string | null;
  client_telephone: string | null;
  marge_ht: string | null;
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
