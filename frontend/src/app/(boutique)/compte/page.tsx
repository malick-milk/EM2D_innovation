import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BadgeStatut } from "@/components/commande";
import { Pagination } from "@/components/pagination";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatDate, formatPrix, parametre } from "@/lib/format";
import { apiCompteJson, sessionFacultative } from "@/lib/session";
import type { CommandeResume, Page } from "@/lib/types";
import { deconnecterClient, deconnecterClientPartout } from "../connexion/actions";

export const metadata: Metadata = { title: "Mon compte", robots: { index: false } };

export default function PageCompte({ searchParams }: PageProps<"/compte">) {
  return (
    <div className="mx-auto w-full max-w-[900px] px-6 py-10">
      <Suspense fallback={<p className="text-ink-muted">Chargement…</p>}>
        <Compte searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Compte({ searchParams }: Pick<PageProps<"/compte">, "searchParams">) {
  const moi = await sessionFacultative();
  if (!moi) redirect("/connexion");
  if (moi.role !== "client") redirect("/admin"); // l'équipe a son back-office

  const page = Math.max(1, Number(parametre((await searchParams).page)) || 1);
  const commandes = await apiCompteJson<Page<CommandeResume>>(`/api/compte/commandes?page=${page}`);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Bonjour {moi.nom_complet}</h1>
          <p className="text-ink-muted">{moi.email}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <form action={deconnecterClientPartout}>
            <Button type="submit" variant="ghost" title="Téléphone perdu, ordinateur partagé : fermez toutes vos sessions">
              Déconnecter tous mes appareils
            </Button>
          </form>
          <form action={deconnecterClient}>
            <Button type="submit" variant="outline">
              Se déconnecter
            </Button>
          </form>
        </div>
      </div>

      <h2 className="mt-10 text-xl font-semibold">Mes commandes</h2>
      {commandes.total === 0 ? (
        <div className="mt-4 rounded-xl bg-white p-6">
          <p>Vous n&apos;avez pas encore commandé depuis votre compte.</p>
          <Link href="/boutique" className={buttonVariants({ className: "mt-4" })}>
            Découvrir la boutique
          </Link>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {commandes.elements.map((c) => (
            <li key={c.id}>
              <Link
                href={`/compte/commandes/${c.numero}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 hover:ring-2 hover:ring-orange-700"
              >
                <span>
                  <span className="font-semibold">{c.numero}</span>
                  <span className="block text-sm text-ink-muted">
                    {formatDate(c.cree_le)} · {c.nombre_articles} article{c.nombre_articles > 1 ? "s" : ""}
                  </span>
                </span>
                <BadgeStatut statut={c.statut} />
                <span className="font-semibold tabular-nums">{formatPrix(c.total_ttc)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} total={commandes.total} taille={commandes.taille} lien={(p) => `/compte?page=${p}`} />
    </>
  );
}
