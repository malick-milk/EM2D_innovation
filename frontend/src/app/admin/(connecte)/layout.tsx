import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { utilisateurConnecte } from "@/lib/session";
import type { Role } from "@/lib/types";
import { seDeconnecter } from "../actions";

export const metadata: Metadata = { title: { default: "Back-office", template: "%s · Back-office EM2D" }, robots: { index: false } };

type Lien = { href: string; libelle: string; roles?: readonly Role[] };

// `roles` absent : lien visible par toute l'équipe. Masquer un lien n'est qu'un
// confort : c'est l'API qui refuse (403) un rôle qui n'a pas le droit.
const LIENS: readonly Lien[] = [
  { href: "/admin", libelle: "Tableau de bord" },
  { href: "/admin/commandes", libelle: "Commandes" },
  { href: "/admin/devis", libelle: "Devis", roles: ["administrateur", "gestionnaire", "comptable"] },
  { href: "/admin/factures", libelle: "Factures" },
  { href: "/admin/clients", libelle: "Clients" },
  { href: "/admin/produits", libelle: "Produits" },
  { href: "/admin/stock", libelle: "Stock" },
  { href: "/admin/achats", libelle: "Achats" },
  { href: "/admin/fournisseurs", libelle: "Fournisseurs" },
  { href: "/admin/livraison", libelle: "Livraison" },
  { href: "/admin/messages", libelle: "Messages" },
  { href: "/admin/finances", libelle: "Finances", roles: ["administrateur", "comptable"] },
  { href: "/admin/depenses", libelle: "Dépenses", roles: ["administrateur", "comptable"] },
  { href: "/admin/revenus", libelle: "Revenus divers", roles: ["administrateur", "comptable"] },
  { href: "/admin/utilisateurs", libelle: "Utilisateurs" },
];

export default function GabaritAdmin({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <aside className="bg-brun text-white lg:w-60 lg:shrink-0">
        <div className="px-5 py-5">
          <Link href="/admin" title="Tableau de bord" className="inline-flex min-h-11 items-center text-[1.75rem]">
            <Logo variante="sombre" sousTitre="Back-office" />
          </Link>
        </div>
        <nav aria-label="Back-office">
          <ul className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col">
            {/* Le rôle vient de la session : en attendant, les liens communs seulement */}
            <Suspense fallback={<Liens role={null} />}>
              <LiensSelonRole />
            </Suspense>
            <li>
              <Link href="/" className="block rounded-lg px-3 py-2 whitespace-nowrap text-white/70 hover:bg-brun-800">
                Voir le site ↗
              </Link>
            </li>
          </ul>
        </nav>
      </aside>
      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-end gap-4 border-b border-border bg-white px-6 py-3">
          {/* Lit la session (cookies) : sous Suspense pour ne pas bloquer le reste */}
          <Suspense fallback={<span className="text-sm text-ink-muted">…</span>}>
            <Utilisateur />
          </Suspense>
          <form action={seDeconnecter}>
            <button type="submit" className="text-sm font-semibold text-orange-700 underline underline-offset-4">
              Se déconnecter
            </button>
          </form>
        </header>
        <main className="flex-1 bg-creme px-6 py-8">{children}</main>
      </div>
    </div>
  );
}

function Liens({ role }: { role: Role | null }) {
  return LIENS.filter((l) => !l.roles || (role && l.roles.includes(role))).map((l) => (
    <li key={l.href}>
      <Link href={l.href} className="block rounded-lg px-3 py-2 whitespace-nowrap hover:bg-brun-800">
        {l.libelle}
      </Link>
    </li>
  ));
}

async function LiensSelonRole() {
  // Même requête que <Utilisateur /> : fetch la déduplique pendant le rendu
  const moi = await utilisateurConnecte();
  return <Liens role={moi.role} />;
}

async function Utilisateur() {
  const moi = await utilisateurConnecte();
  if (moi.role === "client") redirect("/compte"); // un client n'a rien à faire ici
  return (
    <span className="text-sm">
      {moi.nom_complet} · <span className="text-ink-muted">{moi.role}</span>
    </span>
  );
}
