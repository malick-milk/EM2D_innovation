import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { LucideIcon } from "lucide-react";
import { EnTetePage } from "@/components/en-tete-page";
import { EtatVide } from "@/components/etat-vide";
import { Pagination } from "@/components/pagination";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, parametre } from "@/lib/format";
import { ICONES_SECURITE } from "@/lib/icones";
import { apiAdmin } from "@/lib/session";
import type { EvenementSecurite, JournalSecurite } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Sécurité des comptes" };

const FILTRES = [
  { valeur: "tout", libelle: "Tout" },
  { valeur: "echecs", libelle: "Connexions refusées" },
  { valeur: "alertes", libelle: "Alertes" },
] as const;
type Filtre = (typeof FILTRES)[number]["valeur"];

type Action = keyof typeof ICONES_SECURITE;
const LIBELLES: Record<Action, string> = {
  "connexion.echec": "Connexion refusée",
  "connexion.blocage": "Compte bloqué 15 minutes",
  "connexion.reussie": "Connexion",
  "session.reutilisation": "Jeton réutilisé : session fermée",
  "session.deconnexion_partout": "Déconnexion de tous les appareils",
  "utilisateur.cree": "Compte créé",
  "utilisateur.modifie": "Compte modifié",
  "double_auth.activee": "Double authentification activée",
  "double_auth.desactivee": "Double authentification désactivée",
  "double_auth.reinitialisee": "Double authentification réinitialisée par un administrateur",
  "double_auth.code_secours_utilise": "Connexion avec un code de secours",
  "double_auth.codes_regeneres": "Nouveaux codes de secours",
};
const MOTIFS: Record<string, string> = {
  compte_inconnu: "aucun compte avec cet e-mail",
  mot_de_passe: "mauvais mot de passe",
  compte_desactive: "compte désactivé",
  trop_d_echecs: "5 échecs en 15 minutes",
  code_double_auth: "mauvais code de double authentification",
};
// Ce qui mérite qu'on s'arrête : texte en rouge, en plus de l'icône et du mot
const ALERTES = new Set<string>([
  "connexion.blocage",
  "session.reutilisation",
  "double_auth.reinitialisee",
  "double_auth.code_secours_utilise",
]);

export default function PageSecurite({ searchParams }: PageProps<"/admin/securite">) {
  return (
    <>
      <EnTetePage
        rubrique="/admin/securite"
        titre="Sécurité des comptes"
        description="Connexions refusées, comptes bloqués après trop d'essais, jetons de session réutilisés. Tout vient du journal d'audit, qui ne peut être ni modifié ni effacé."
      />
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement du journal…</p>}>
        <Journal searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Journal({ searchParams }: Pick<PageProps<"/admin/securite">, "searchParams">) {
  const parametres = await searchParams;
  const demande = parametre(parametres.filtre);
  // Une valeur inconnue dans l'URL retombe sur « tout » (l'API refuserait : 422)
  const filtre: Filtre = FILTRES.some((f) => f.valeur === demande) ? (demande as Filtre) : "tout";
  const page = Math.max(1, Number(parametre(parametres.page)) || 1);

  const reponse = await apiAdmin(`/api/admin/securite?filtre=${filtre}&page=${page}`);
  if (reponse.status === 403) return <p className="mt-6">Cette page est réservée aux administrateurs.</p>;
  const journal = (await reponse.json()) as JournalSecurite;
  const r = journal.resume;

  return (
    <>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Compteur libelle="Connexions refusées" periode="24 dernières heures" valeur={r.echecs_24h} icone={ICONES_SECURITE["connexion.echec"]} />
        <Compteur libelle="Comptes bloqués" periode="24 dernières heures" valeur={r.blocages_24h} icone={ICONES_SECURITE["connexion.blocage"]} alerte />
        <Compteur libelle="Jetons réutilisés" periode="7 derniers jours" valeur={r.reutilisations_7j} icone={ICONES_SECURITE["session.reutilisation"]} alerte />
        <Compteur libelle="Sessions ouvertes" periode="en ce moment, tous comptes" valeur={r.sessions_actives} icone={ICONES_SECURITE["connexion.reussie"]} />
      </ul>

      <details className="mt-4 rounded-xl bg-white p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Que faire en cas d&apos;alerte ?</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            <strong>Quelques connexions refusées</strong> : souvent une faute de frappe. Rien à faire.
          </li>
          <li>
            <strong>Un compte de l&apos;équipe bloqué</strong> : demandez à la personne si c&apos;était elle. Sinon,
            quelqu&apos;un cherche son mot de passe : faites-le changer pour une phrase de passe.
          </li>
          <li>
            <strong>Un jeton réutilisé</strong> : la session a été fermée automatiquement. Si cela se répète pour le même
            compte, son navigateur ou son poste est peut-être compromis.
          </li>
        </ul>
      </details>

      <nav aria-label="Filtrer le journal" className="mt-6 flex flex-wrap gap-2">
        {FILTRES.map((f) => (
          <Link
            key={f.valeur}
            href={`/admin/securite?filtre=${f.valeur}`}
            aria-current={f.valeur === filtre ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center rounded-full px-4 font-semibold",
              f.valeur === filtre ? "bg-orange-700 text-white" : "border border-border bg-white hover:bg-orange-100",
            )}
          >
            {f.libelle}
          </Link>
        ))}
      </nav>

      {journal.evenements.length === 0 ? (
        <div className="mt-6 rounded-xl bg-white">
          <EtatVide>Aucun événement.</EtatVide>
        </div>
      ) : (
        <div className="mt-6 rounded-xl bg-white p-2">
          <Table>
            <TableCaption className="sr-only">Journal de sécurité, le plus récent en premier</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Événement</TableHead>
                <TableHead>Compte</TableHead>
                <TableHead>Adresse IP</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {journal.evenements.map((e) => (
                <Ligne key={e.id} e={e} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <Pagination
        page={journal.page}
        total={journal.total}
        taille={journal.taille}
        lien={(p) => `/admin/securite?filtre=${filtre}&page=${p}`}
      />
    </>
  );
}

function Compteur({ libelle, periode, valeur, icone: Icone, alerte = false }: { libelle: string; periode: string; valeur: number; icone: LucideIcon; alerte?: boolean }) {
  const enAlerte = alerte && valeur > 0;
  return (
    <li className="rounded-xl bg-white p-5">
      <p className="flex items-center justify-between gap-2 text-sm text-ink-muted">
        {libelle}
        <span aria-hidden className={cn("grid size-8 place-items-center rounded-lg", enAlerte ? "bg-danger/10 text-danger" : "bg-sable-100 text-orange-700")}>
          <Icone className="size-4" />
        </span>
      </p>
      <p className={cn("mt-1 text-2xl font-bold tabular-nums", enAlerte && "text-danger")}>{valeur}</p>
      <p className="text-sm text-ink-muted">{periode}</p>
    </li>
  );
}

function Ligne({ e }: { e: EvenementSecurite }) {
  const connue = e.action in LIBELLES;
  const Icone = connue ? ICONES_SECURITE[e.action as Action] : ICONES_SECURITE["utilisateur.modifie"];
  return (
    <TableRow>
      <TableCell className="whitespace-nowrap tabular-nums">{formatDate(e.cree_le)}</TableCell>
      <TableCell>
        <span className={cn("inline-flex items-center gap-2 font-semibold", ALERTES.has(e.action) && "text-danger")}>
          <Icone aria-hidden className="size-4 shrink-0" />
          {connue ? LIBELLES[e.action as Action] : e.action}
        </span>
        <Details e={e} />
      </TableCell>
      <TableCell>
        {e.email ? (
          <>
            {e.nom}
            <span className="block text-sm text-ink-muted">{e.email}</span>
          </>
        ) : (
          <span className="text-ink-muted">Compte inconnu</span>
        )}
      </TableCell>
      <TableCell className="font-mono text-sm">{e.adresse_ip ?? "—"}</TableCell>
    </TableRow>
  );
}

/** Le détail utile de chaque événement, en clair (jamais le JSON brut). */
function Details({ e }: { e: EvenementSecurite }) {
  const d = e.details ?? {};
  let texte: string | null = null;
  if (typeof d.motif === "string") texte = MOTIFS[d.motif] ?? d.motif;
  else if (typeof d.sessions_revoquees === "number") texte = `${d.sessions_revoquees} session(s) fermée(s)`;
  else if (typeof d.autres_sessions_fermees === "number") texte = `${d.autres_sessions_fermees} autre(s) session(s) fermée(s)`;
  else if (typeof d.codes_restants === "number") texte = `${d.codes_restants} code(s) de secours restant(s)`;
  else if (e.action === "utilisateur.cree" && typeof d.role === "string") texte = `rôle : ${d.role}`;
  else if (e.action === "utilisateur.modifie") {
    const morceaux = [];
    if (typeof d.role === "string") morceaux.push(`rôle : ${d.role}`);
    if (typeof d.actif === "boolean") morceaux.push(d.actif ? "actif" : "désactivé");
    texte = morceaux.join(", ") || null;
  }
  return texte ? <span className="block text-sm text-ink-muted">{texte}</span> : null;
}
