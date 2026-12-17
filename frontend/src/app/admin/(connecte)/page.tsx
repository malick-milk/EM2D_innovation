import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { lireEtatSante } from "@/lib/api";
import { apiAdmin, apiAdminJson } from "@/lib/session";
import type { DemandeContact, Page, ProduitAdmin, ResumeStock } from "@/lib/types";
import { TexteEtat } from "@/components/ui/texte-etat";
import { EnTetePage } from "@/components/en-tete-page";
import { ICONES, ICONES_RUBRIQUES } from "@/lib/icones";

const LIBELLES_SERVICES: Record<string, string> = {
  base_de_donnees: "Base de données (PostgreSQL)",
  cache: "Cache (Redis)",
};

export default function TableauDeBord() {
  return (
    <>
      <EnTetePage
        rubrique="/admin"
        titre="Tableau de bord"
      />
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Indicateurs />
      </Suspense>
      <section className="mt-8 rounded-xl bg-white p-6">
        <h2 className="text-xl font-semibold">État de la plateforme</h2>
        <Suspense fallback={<p className="mt-4 text-ink-muted">Vérification en cours…</p>}>
          <EtatPlateforme />
        </Suspense>
      </section>
    </>
  );
}

async function Indicateurs() {
  // Promise.all : les deux appels partent en même temps au lieu de l'un après l'autre
  const [produits, reponseMessages, compteurs, stock] = await Promise.all([
    apiAdminJson<Page<ProduitAdmin>>("/api/admin/produits?taille=1"),
    apiAdmin("/api/admin/demandes-contact?statut=nouvelle"),
    apiAdminJson<Record<string, number>>("/api/admin/commandes/compteurs"),
    apiAdminJson<ResumeStock>("/api/admin/stock/resume"),
  ]);
  // Un comptable n'a pas accès aux messages (403) : on n'affiche pas la carte
  const messages = reponseMessages.ok ? ((await reponseMessages.json()) as DemandeContact[]) : null;
  return (
    <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      <Carte titre="Commandes à confirmer" icone={ICONES.attente} valeur={compteurs.en_attente ?? 0} lien="/admin/commandes?statut=en_attente" />
      <Carte
        titre="Commandes en cours"
        icone={ICONES_RUBRIQUES["/admin/commandes"]}
        valeur={(compteurs.confirmee ?? 0) + (compteurs.preparee ?? 0) + (compteurs.expediee ?? 0)}
        lien="/admin/commandes"
      />
      <Carte titre="Produits au catalogue" icone={ICONES_RUBRIQUES["/admin/produits"]} valeur={produits.total} lien="/admin/produits" />
      <Carte titre="Produits à réapprovisionner" icone={ICONES_RUBRIQUES["/admin/stock"]} valeur={stock.ruptures + stock.stock_bas} lien="/admin/stock" />
      {messages && <Carte titre="Nouveaux messages" icone={ICONES_RUBRIQUES["/admin/messages"]} valeur={messages.length} lien="/admin/messages" />}
    </div>
  );
}

function Carte({ titre, icone: Icone, valeur, lien }: { titre: string; icone: LucideIcon; valeur: number; lien: string }) {
  return (
    <Link href={lien} className="group flex items-start justify-between gap-4 rounded-xl bg-white p-6 transition-shadow hover:shadow-[0_4px_16px_rgba(43,30,23,0.08)]">
      <span>
        <span className="block text-sm text-ink-muted">{titre}</span>
        <span className="mt-2 block text-3xl font-bold">{valeur}</span>
      </span>
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-100 text-orange-700 transition-colors group-hover:bg-orange-700 group-hover:text-white">
        <Icone className="size-5" />
      </span>
    </Link>
  );
}

async function EtatPlateforme() {
  const etat = await lireEtatSante();
  if (etat === null) {
    return <TexteEtat type="erreur" className="mt-4">L&apos;API ne répond pas.</TexteEtat>;
  }
  return (
    <ul className="mt-4 space-y-2">
      <LigneEtat nom={`API (FastAPI ${etat.version})`} etat="ok" />
      {Object.entries(etat.services).map(([nom, valeur]) => (
        <LigneEtat key={nom} nom={LIBELLES_SERVICES[nom] ?? nom} etat={valeur} />
      ))}
    </ul>
  );
}

function LigneEtat({ nom, etat }: { nom: string; etat: string }) {
  const ok = etat === "ok";
  // L'état est dit en toutes lettres, pas seulement en couleur (DESIGN_SYSTEM §2.4)
  return (
    <li className="flex items-center gap-3">
      <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-sm font-semibold text-white ${ok ? "bg-success" : "bg-danger"}`}>
        {ok ? <ICONES.succes aria-hidden className="size-3.5" /> : <ICONES.refuse aria-hidden className="size-3.5" />}
        {ok ? "Opérationnel" : "Indisponible"}
      </span>
      <span>{nom}</span>
    </li>
  );
}
