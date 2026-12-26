import {
  Apple,
  Backpack,
  BatteryFull,
  Briefcase,
  Clapperboard,
  Database,
  Feather,
  Gamepad2,
  House,
  LaptopMinimal,
  Recycle,
  ChartLine,
  Eye,
  Files,
  Footprints,
  Globe,
  Megaphone,
  Monitor,
  MousePointerClick,
  SearchX,
  Share2,
  Smartphone,
  Tablet,
  Target,
  Undo2,
  ArrowUpDown,
  ArrowDownRight,
  ArrowLeft,
  ArrowRightLeft,
  ArrowUpRight,
  Archive,
  BadgeCheck,
  Banknote,
  Building2,
  Check,
  Headset,
  ShoppingCart,
  ArrowRight,
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CircleX,
  ClipboardList,
  Clock,
  Download,
  ExternalLink,
  FilePen,
  FileSpreadsheet,
  FileText,
  Filter,
  HandCoins,
  Hourglass,
  ImagePlus,
  Inbox,
  LayoutDashboard,
  LogOut,
  type LucideIcon,
  Mail,
  Minus,
  Package,
  PackageOpen,
  PackageCheck,
  PackagePlus,
  Paperclip,
  Pencil,
  Percent,
  PiggyBank,
  Plus,
  ShoppingBasket,
  ReceiptText,
  RotateCcw,
  Search,
  Send,
  SpellCheck,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Truck,
  UserRound,
  Users,
  UserCog,
  Wallet,
  Warehouse,
  X,
  KeyRound,
  Lock,
  LogIn,
  ShieldOff,
  ListRestart,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  UserPlus,
  BadgePercent,
  ChevronDown,
  CircleHelp,
  Laptop,
  LayoutGrid,
  Menu,
  Sparkles,
  Wrench,
} from "lucide-react";
import type { AppareilVisite, ReponsesGuide, SourceVisite, StatutBon, StatutCommande, StatutDevis } from "@/lib/types";

/**
 * Dictionnaire des icônes (DESIGN_SYSTEM §11) : une NOTION = une icône, partout.
 *
 * Les écrans importent `ICONES.retour`, jamais `ArrowLeft` directement : si l'on
 * change d'avis sur une icône, on la change ici et tout le site suit. Toutes
 * viennent de Lucide, la bibliothèque d'icônes de shadcn/ui (components.json :
 * "iconLibrary": "lucide"), donc même trait (2 px), même grille (24 px), mêmes
 * coins arrondis.
 */
export const ICONES = {
  // Navigation et actions
  retour: ArrowLeft,
  precedent: ChevronLeft,
  suivant: ChevronRight,
  externe: ExternalLink,
  ajouter: Plus,
  moins: Minus,
  modifier: Pencil,
  supprimer: Trash2,
  retirer: X,
  rechercher: Search,
  filtrer: Filter,
  trier: ArrowUpDown,
  envoyer: Send,
  telecharger: Download,
  convertir: ArrowRightLeft,
  annuler: RotateCcw,
  deconnexion: LogOut,
  utilisateur: UserRound,
  voirPlus: ArrowRight,
  // Boutique : services promis au client (bandeau, fiche produit, accueil)
  livraison: Truck,
  paiement: Wallet,
  conseil: Headset,
  suivi: PackageCheck,
  entreprise: Building2,
  panierAchat: ShoppingCart,
  ajoute: Check,
  // Navigation de la boutique (D-036)
  menu: Menu,
  fermer: X,
  deplier: ChevronDown,
  catalogue: LayoutGrid,
  portable: Laptop,
  nouveautes: Sparkles,
  services: Wrench,
  promos: BadgePercent,
  aide: CircleHelp,
  // Fiche d'un ordinateur portable (D-039)
  garantie: ShieldCheck,
  poids: Feather,
  autonomie: BatteryFull,
  critereRempli: Check,
  critereManquant: Minus,
  // Documents
  pdf: FileText,
  excel: FileSpreadsheet,
  piece: Paperclip,
  photo: ImagePlus,
  facture: ReceiptText,
  archiver: Archive,
  // États (toujours avec un mot : jamais l'icône seule pour dire un état)
  succes: CircleCheck,
  erreur: CircleAlert,
  refuse: CircleX,
  attente: Clock,
  expire: Hourglass,
  brouillon: FilePen,
  vide: Inbox,
  hausse: ArrowUpRight,
  baisse: ArrowDownRight,
  stable: Minus,
  // Indicateurs
  chiffreAffaires: TrendingUp,
  marge: Percent,
  commandes: ShoppingBag,
  panier: ShoppingBasket,
  encaissements: Wallet,
  charges: HandCoins,
  revenus: PiggyBank,
  achats: PackagePlus,
  // Audience (D-029)
  visites: Footprints,
  pagesVues: Eye,
  pagesParVisite: Files,
  conversion: Target,
  rebond: Undo2,
  rechercheVide: SearchX,
  rechercheApprochee: SpellCheck,
} as const satisfies Record<string, LucideIcon>;

/** D'où viennent les visites : une icône par source (avec le mot, toujours). */
export const ICONES_SOURCE = {
  direct: MousePointerClick,
  moteur: Search,
  reseau_social: Share2,
  site: Globe,
  campagne: Megaphone,
  interne: MousePointerClick,
} as const satisfies Record<SourceVisite, LucideIcon>;

export const ICONES_APPAREIL = {
  mobile: Smartphone,
  tablette: Tablet,
  ordinateur: Monitor,
} as const satisfies Record<AppareilVisite, LucideIcon>;

/**
 * Guide « Votre portable » (D-039) : l'illustration de chaque réponse. Imbriqué par
 * question, car « bureau » existe deux fois (usage ET mobilité) avec deux sens.
 * Typé par les réponses : une réponse ajoutée sans icône ne compile pas.
 */
export const ICONES_GUIDE = {
  etat: { neuf: PackageCheck, reconditionne: Recycle, egal: Sparkles },
  systeme: { pc: LaptopMinimal, mac: Apple, nsp: CircleHelp },
  usage: { gaming: Gamepad2, maison: House, bureau: Briefcase, creation: Clapperboard, donnees: Database },
  budget: { "0-300": Wallet, "300-600": Wallet, "600-1000": Wallet, "1000+": Wallet },
  mobilite: { quotidien: Backpack, parfois: Footprints, bureau: Monitor },
} as const satisfies { [Q in keyof ReponsesGuide]: Record<ReponsesGuide[Q], LucideIcon> };

/** Rubriques du back-office : la même icône dans le menu et en tête de page. */
export const ICONES_RUBRIQUES = {
  "/admin": LayoutDashboard,
  "/admin/commandes": ShoppingBag,
  "/admin/devis": FilePen,
  "/admin/factures": ReceiptText,
  "/admin/clients": Users,
  "/admin/audience": ChartLine,
  "/admin/produits": Package,
  "/admin/stock": Warehouse,
  "/admin/achats": ClipboardList,
  "/admin/fournisseurs": Building2,
  "/admin/livraison": Truck,
  "/admin/messages": Mail,
  "/admin/finances": ChartColumn,
  "/admin/depenses": HandCoins,
  "/admin/revenus": Banknote,
  "/admin/utilisateurs": UserCog,
  "/admin/securite": ShieldCheck,
  "/admin/compte": UserRound,
} as const satisfies Record<string, LucideIcon>;

/** Journal de sécurité (D-033) : une icône par type d'événement, avec le mot. */
export const ICONES_SECURITE = {
  "connexion.echec": ShieldX,
  "connexion.blocage": Lock,
  "connexion.reussie": LogIn,
  "session.reutilisation": ShieldAlert,
  "session.deconnexion_partout": LogOut,
  "utilisateur.cree": UserPlus,
  "utilisateur.modifie": UserCog,
  "double_auth.activee": ShieldCheck,
  "double_auth.desactivee": ShieldOff,
  "double_auth.reinitialisee": RotateCcw,
  "double_auth.code_secours_utilise": KeyRound,
  "double_auth.codes_regeneres": ListRestart,
} as const satisfies Record<string, LucideIcon>;

export type Rubrique = keyof typeof ICONES_RUBRIQUES;

/**
 * États (badges) : l'icône double le mot, elle ne le remplace jamais.
 * Typées par le statut : un statut ajouté sans icône est une erreur de compilation.
 */
export const ICONES_STATUT_COMMANDE = {
  en_attente: Clock,
  confirmee: BadgeCheck,
  preparee: PackageOpen,
  expediee: Truck,
  livree: PackageCheck,
  annulee: CircleX,
} as const satisfies Record<StatutCommande, LucideIcon>;

export const ICONES_STATUT_DEVIS = {
  brouillon: FilePen,
  envoye: Send,
  accepte: CircleCheck,
  refuse: CircleX,
  expire: Hourglass,
} as const satisfies Record<StatutDevis, LucideIcon>;

export const ICONES_STATUT_BON = {
  brouillon: FilePen,
  envoye: Send,
  partiellement_recu: PackageOpen,
  recu: PackageCheck,
  annule: CircleX,
} as const satisfies Record<StatutBon, LucideIcon>;
