import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { classesBouton, cn } from "@/components/ui/classes";
import { formatDate, parametre } from "@/lib/format";
import { apiAdmin } from "@/lib/session";
import type { DemandeContact } from "@/lib/types";
import { changerStatutDemande } from "../../actions";
import { EnTetePage } from "@/components/en-tete-page";
import { EtatVide } from "@/components/etat-vide";

export const metadata: Metadata = { title: "Messages" };

const ONGLETS = [
  { statut: "nouvelle", libelle: "Nouveaux" },
  { statut: "traitee", libelle: "Traités" },
  { statut: "archivee", libelle: "Archivés" },
] as const;

const SUJETS: Record<DemandeContact["sujet"], string> = {
  produit: "Produit",
  commande: "Commande",
  entreprise: "Entreprise",
  autre: "Autre",
};

export default function Messages({ searchParams }: PageProps<"/admin/messages">) {
  return (
    <>
      <EnTetePage
        rubrique="/admin/messages"
        titre="Messages du formulaire de contact"
      />
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Liste searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Liste({ searchParams }: { searchParams: PageProps<"/admin/messages">["searchParams"] }) {
  const statut = parametre((await searchParams).statut) ?? "nouvelle";
  const reponse = await apiAdmin(`/api/admin/demandes-contact?statut=${encodeURIComponent(statut)}`);
  if (reponse.status === 403) return <p className="mt-6">Votre rôle ne donne pas accès aux messages.</p>;
  const demandes = (await reponse.json()) as DemandeContact[];

  return (
    <>
      <nav aria-label="Filtrer" className="mt-6 flex gap-2">
        {ONGLETS.map((o) => (
          <Link
            key={o.statut}
            href={`/admin/messages?statut=${o.statut}`}
            aria-current={o.statut === statut ? "page" : undefined}
            className={cn("rounded-full px-4 py-2 font-semibold", o.statut === statut ? "bg-brun text-white" : "bg-white hover:bg-orange-100")}
          >
            {o.libelle}
          </Link>
        ))}
      </nav>
      {demandes.length === 0 && <p className="mt-6 rounded-xl bg-white text-center">
          <EtatVide>Aucun message.</EtatVide>
        </p>}
      <ul className="mt-6 space-y-4">
        {demandes.map((d) => (
          <li key={d.id} className="rounded-xl bg-white p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold">
                {d.nom} <span className="ml-2 rounded-md bg-orange-100 px-2 py-0.5 text-sm">{SUJETS[d.sujet]}</span>
              </p>
              <p className="text-sm text-ink-muted">{formatDate(d.cree_le)}</p>
            </div>
            <p className="mt-1 text-sm">
              {d.email && (
                <a href={`mailto:${d.email}`} className="text-orange-700 underline">
                  {d.email}
                </a>
              )}
              {d.email && d.telephone && " · "}
              {d.telephone && (
                <a href={`tel:${d.telephone}`} className="text-orange-700 underline">
                  {d.telephone}
                </a>
              )}
            </p>
            {/* Le texte d'un visiteur est affiché tel quel : React l'échappe, aucun HTML n'est interprété */}
            <p className="mt-3 whitespace-pre-line">{d.message}</p>
            <div className="mt-4 flex gap-2">
              {d.statut !== "traitee" && <BoutonStatut id={d.id} statut="traitee" libelle="Marquer comme traité" />}
              {d.statut !== "archivee" && <BoutonStatut id={d.id} statut="archivee" libelle="Archiver" />}
              {d.statut !== "nouvelle" && <BoutonStatut id={d.id} statut="nouvelle" libelle="Remettre en nouveau" />}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function BoutonStatut({ id, statut, libelle }: { id: number; statut: string; libelle: string }) {
  return (
    <form action={changerStatutDemande}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="statut" value={statut} />
      <button type="submit" className={classesBouton("secondaire", true)}>
        {libelle}
      </button>
    </form>
  );
}
