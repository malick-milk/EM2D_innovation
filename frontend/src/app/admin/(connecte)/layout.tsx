import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { utilisateurConnecte } from "@/lib/session";
import { ICONES, type Rubrique } from "@/lib/icones";
import type { Role } from "@/lib/types";
import { LienMenu, LienMenuStatique } from "./lien-menu";
import { seDeconnecter, seDeconnecterPartout } from "../actions";

export const metadata: Metadata = { title: { default: "Back-office", template: "%s · Back-office EM2D" }, robots: { index: false } };

type Lien = { href: Rubrique; libelle: string; roles?: readonly Role[] };
type Groupe = { titre: string | null; liens: readonly Lien[] };

const FINANCES: readonly Role[] = ["administrateur", "comptable"];

// `roles` absent : lien visible par toute l'équipe. Masquer un lien n'est qu'un
// confort : c'est l'API qui refuse (403) un rôle qui n'a pas le droit.
const GROUPES: readonly Groupe[] = [
  { titre: null, liens: [{ href: "/admin", libelle: "Tableau de bord" }] },
  {
    titre: "Ventes",
    liens: [
      { href: "/admin/commandes", libelle: "Commandes" },
      { href: "/admin/devis", libelle: "Devis", roles: ["administrateur", "gestionnaire", "comptable"] },
      { href: "/admin/factures", libelle: "Factures" },
      { href: "/admin/clients", libelle: "Clients" },
      { href: "/admin/audience", libelle: "Audience du site", roles: ["administrateur", "gestionnaire"] },
    ],
  },
  {
    titre: "Catalogue et stock",
    liens: [
      { href: "/admin/produits", libelle: "Produits" },
      { href: "/admin/stock", libelle: "Stock" },
      { href: "/admin/achats", libelle: "Achats" },
      { href: "/admin/fournisseurs", libelle: "Fournisseurs" },
      { href: "/admin/livraison", libelle: "Livraison" },
    ],
  },
  {
    titre: "Finances",
    liens: [
      { href: "/admin/finances", libelle: "Tableau financier", roles: FINANCES },
      { href: "/admin/depenses", libelle: "Dépenses", roles: FINANCES },
      { href: "/admin/revenus", libelle: "Revenus divers", roles: FINANCES },
    ],
  },
  {
    titre: "Administration",
    liens: [
      { href: "/admin/messages", libelle: "Messages" },
      { href: "/admin/utilisateurs", libelle: "Utilisateurs" },
      { href: "/admin/securite", libelle: "Sécurité", roles: ["administrateur"] },
      { href: "/admin/compte", libelle: "Mon compte" },
    ],
  },
];

export default function GabaritAdmin({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <aside className="bg-brun text-white lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:shrink-0 lg:overflow-y-auto">
        <div className="px-5 py-5">
          <Link href="/admin" title="Tableau de bord" className="inline-flex min-h-11 items-center text-[1.75rem]">
            <Logo variante="sombre" sousTitre="Back-office" />
          </Link>
        </div>
        <nav aria-label="Back-office">
          <ul className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col">
            {/* Le rôle vient de la session : en attendant, les liens communs seulement */}
            <Suspense fallback={<Liens role={null} statique />}>
              <LiensSelonRole />
            </Suspense>
            <li className="lg:mt-4 lg:border-t lg:border-white/10 lg:pt-4">
              <Link
                href="/"
                className="flex min-h-11 items-center gap-3 rounded-lg px-3 whitespace-nowrap text-white/70 hover:bg-brun-800 hover:text-white"
              >
                <ICONES.externe aria-hidden className="size-5 shrink-0 text-white/60" />
                Voir le site
              </Link>
            </li>
          </ul>
        </nav>
      </aside>
      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-end gap-2 border-b border-border bg-white px-6 py-2">
          {/* Lit la session (cookies) : sous Suspense pour ne pas bloquer le reste */}
          <Suspense fallback={<span className="text-sm text-ink-muted">…</span>}>
            <Utilisateur />
          </Suspense>
          <form action={seDeconnecterPartout} className="hidden sm:block">
            <button
              type="submit"
              title="Ferme vos sessions sur tous les appareils (téléphone perdu, poste partagé)"
              className="inline-flex min-h-11 items-center rounded-full px-3 text-sm text-ink-muted hover:bg-creme hover:text-ink"
            >
              Déconnecter partout
            </button>
          </form>
          <form action={seDeconnecter}>
            <button
              type="submit"
              className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-orange-700 hover:bg-orange-100"
            >
              <ICONES.deconnexion aria-hidden className="size-4" />
              Se déconnecter
            </button>
          </form>
        </header>
        <main className="flex-1 bg-creme px-6 py-8">{children}</main>
      </div>
    </div>
  );
}

function Liens({ role, statique = false }: { role: Role | null; statique?: boolean }) {
  const Lien = statique ? LienMenuStatique : LienMenu;
  return GROUPES.map((groupe) => {
    const visibles = groupe.liens.filter((l) => !l.roles || (role && l.roles.includes(role)));
    if (visibles.length === 0) return null; // pas de titre de section vide
    return [
      // Titres de section : sur grand écran seulement (sur téléphone, le menu défile à l'horizontale)
      groupe.titre && (
        <li key={groupe.titre} className="hidden px-3 pt-5 pb-1 text-xs font-semibold tracking-wider text-white/50 uppercase lg:block">
          {groupe.titre}
        </li>
      ),
      ...visibles.map((l) => (
        <li key={l.href}>
          <Lien href={l.href} libelle={l.libelle} />
        </li>
      )),
    ];
  });
}

async function LiensSelonRole() {
  // Même requête que <Utilisateur /> : fetch la déduplique pendant le rendu
  const moi = await utilisateurConnecte();
  return <Liens role={moi.role} />;
}

async function Utilisateur() {
  const moi = await utilisateurConnecte();
  if (moi.role === "client") redirect("/compte"); // un client n'a rien à faire ici
  const initiales = moi.nom_complet
    .split(/\s+/)
    .slice(0, 2)
    .map((mot) => mot.charAt(0).toUpperCase())
    .join("");
  return (
    <Link href="/admin/compte" className="flex items-center gap-3 rounded-full py-1 pr-3 pl-1 hover:bg-creme">
      <span aria-hidden className="grid size-9 place-items-center rounded-full bg-sable text-sm font-bold text-brun">
        {initiales}
      </span>
      <span className="text-sm leading-tight">
        <span className="block font-semibold">{moi.nom_complet}</span>
        {/* Sans double authentification : un rappel discret, jusqu'à l'activation (D-034) */}
        {moi.double_authentification ? (
          <span className="block text-ink-muted capitalize">{moi.role}</span>
        ) : (
          <span className="block font-semibold text-danger">Protéger mon compte</span>
        )}
      </span>
    </Link>
  );
}
