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
