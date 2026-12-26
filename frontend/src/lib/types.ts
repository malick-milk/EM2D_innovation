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

export type ProduitDetail = ProduitResume & {
  description: string | null;
  images: Image[];
  /** D-039 : seulement pour les ordinateurs portables. */
  fiche_portable: FichePortable | null;
};

// --- Guide « Votre portable » (D-039) : mêmes listes que les Literal de l'API ----
export type EtatPortable = "neuf" | "reconditionne";
export type Systeme = "pc" | "mac";
export type Usage = "gaming" | "maison" | "bureau" | "creation" | "donnees";

export type FichePortable = {
  etat: EtatPortable;
  systeme: Systeme;
  usages: Usage[];
  poids_kg: string | null; // décimal en texte, comme les montants
  autonomie_h: number | null;
};

/** Les cinq réponses du guide ; « egal » (peu importe) et « nsp » (je ne sais pas) acceptent tout. */
export type ReponsesGuide = {
  etat: EtatPortable | "egal";
  systeme: Systeme | "nsp";
  usage: Usage;
  budget: "0-300" | "300-600" | "600-1000" | "1000+";
  mobilite: "quotidien" | "parfois" | "bureau";
};

export type ResultatGuide = {
  produit: ProduitResume;
  fiche: FichePortable;
  criteres: Record<keyof ReponsesGuide, boolean>;
  score: number;
};

export type ProduitAdmin = ProduitDetail & {
  prix_achat_ref: string;
  marge_ht: string;
  stock_actuel: number;
  seuil_alerte: number;
  publie: boolean;
  actif: boolean;
};

export type Page<T> = { elements: T[]; total: number; page: number; taille: number };

/** Produits de la boutique : `approchee` vaut true quand rien ne correspondait exactement
 * à la recherche et que ce sont les produits les plus ressemblants (D-030). */
export type PageProduits = Page<ProduitResume> & { approchee: boolean };

export type Role = "administrateur" | "gestionnaire" | "comptable" | "client";

export type Utilisateur = {
  id: number;
  email: string;
  nom_complet: string;
  role: Role;
  actif: boolean;
  derniere_connexion: string | null;
  double_authentification: boolean; // D-034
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

// --- Étape 5 : devis, dépenses, revenus, indicateurs --------------------------------

export type StatutDevis = "brouillon" | "envoye" | "accepte" | "refuse" | "expire";

export type DevisResume = {
  id: number;
  numero: string;
  client_id: number;
  client_nom: string;
  /** Statut EFFECTIF : « expire » est calculé par l'API quand la date est passée. */
  statut: StatutDevis;
  valide_jusqu_au: string;
  total_ttc: string;
  cree_le: string;
  commande_id: number | null;
  commande_numero: string | null;
};

export type LigneDevis = {
  id: number;
  produit_id: number;
  libelle: string;
  quantite: number;
  prix_unitaire_ht: string;
  remise_pct: string;
  taux_tva: string;
  total_ht: string;
};

export type DevisDetail = DevisResume & {
  client_telephone: string | null;
  client_email: string | null;
  sous_total_ht: string;
  total_tva: string;
  notes: string | null;
  lignes: LigneDevis[];
};

export type CategorieDepense = { id: number; nom: string; charge: boolean };

export type Depense = {
  id: number;
  categorie_id: number;
  categorie_nom: string;
  charge: boolean;
  libelle: string;
  montant: string;
  date_depense: string;
  fournisseur_id: number | null;
  fournisseur_nom: string | null;
  bon_commande_id: number | null;
  bon_commande_numero: string | null;
  moyen_paiement: MoyenDepense | null;
  a_piece: boolean;
  cree_le: string;
};

export type MoyenDepense = "especes" | "wave" | "orange_money" | "carte" | "virement" | "cheque";
export type NatureRevenu = "subvention" | "apport" | "exceptionnel" | "autre";

export type Revenu = { id: number; libelle: string; nature: NatureRevenu; montant: string; date_revenu: string; cree_le: string };
export type RevenuConsolide = { date_revenu: string; origine: string; reference: string; montant: string };

/** Une page d'éléments + le nombre et la somme de TOUS ceux du filtre. */
export type ListeMontants<T> = { elements: T[]; nombre: number; total: string };

export type Comparaison = { valeur: string; precedente: string; evolution_pct: string | null };

export type Kpi = {
  periode: { debut: string; fin: string; jours: number; precedente_debut: string; precedente_fin: string };
  ca_ht: Comparaison;
  marge_brute: Comparaison;
  taux_marge: Comparaison;
  nb_commandes: Comparaison;
  panier_moyen: Comparaison;
  encaissements: Comparaison;
  revenus_divers: Comparaison;
  charges: Comparaison;
  achats_marchandises: Comparaison;
  resultat: Comparaison;
  creances: { total: string; nombre: number; tranches: { tranche: "0-30" | "31-60" | "61-90" | "plus-90"; nombre: number; montant: string }[] };
  stock: {
    valeur: string;
    ruptures: number;
    stock_bas: number;
    cout_des_ventes: string;
    rotation_annuelle: string | null;
    jours_de_stock: string | null;
  };
  devis: { emis: number; acceptes: number; taux_transformation: string | null };
  mois: { mois: string; ca_ht: string; marge_brute: string; charges: string }[];
  top_produits: { produit_id: number; reference: string; nom: string; quantite: number; ca_ht: string; marge_brute: string }[];
  par_categorie: { categorie: string; ca_ht: string; marge_brute: string }[];
};

// --- Audience (D-029) ---------------------------------------------------------------

export type SourceVisite = "direct" | "moteur" | "reseau_social" | "site" | "campagne" | "interne";
export type AppareilVisite = "mobile" | "tablette" | "ordinateur";
export type EtapeEntonnoir = "visite" | "produit" | "panier" | "commande_page" | "commande";

export type Audience = {
  periode: Kpi["periode"];
  visites: Comparaison;
  pages_vues: Comparaison;
  pages_par_visite: Comparaison;
  taux_ajout_panier: Comparaison;
  taux_conversion: Comparaison;
  taux_rebond: string | null;
  jours: { jour: string; visites: number; pages_vues: number }[];
  entonnoir: { etape: EtapeEntonnoir; visites: number }[];
  sources: { source: SourceVisite; visites: number; commandes: number }[];
  referents: { referent: string; source: SourceVisite; visites: number }[];
  appareils: { appareil: AppareilVisite; visites: number; commandes: number }[];
  heures: { heure: number; pages_vues: number }[];
  produits: { produit_id: number; nom: string; reference: string; vues: number; visites: number; ajouts: number }[];
  recherches: { recherche: string; nombre: number; resultats: number }[];
  recherches_sans_resultat: { recherche: string; nombre: number; resultats: number }[];
};

/** Journal de sécurité du back-office (D-033). */
export type EvenementSecurite = {
  id: number;
  action: string;
  cree_le: string;
  adresse_ip: string | null;
  email: string | null;
  nom: string | null;
  details: Record<string, unknown> | null;
};
export type JournalSecurite = {
  resume: { echecs_24h: number; blocages_24h: number; reutilisations_7j: number; sessions_actives: number };
  evenements: EvenementSecurite[];
  total: number;
  page: number;
  taille: number;
};

/** Double authentification (D-034). */
export type StatutDoubleAuth = { active: boolean; codes_restants: number };
export type EtatDoubleAuth = EtatFormulaire & {
  qr?: string; // image data:… du QR code
  secret?: string; // même secret, à taper à la main
  codes?: string[]; // codes de secours, montrés une seule fois
};
