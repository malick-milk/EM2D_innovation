import type { Metadata } from "next";
import { Suspense } from "react";
import { classesBouton } from "@/components/ui/classes";
import { formatDate } from "@/lib/format";
import { apiAdmin, utilisateurConnecte } from "@/lib/session";
import type { Utilisateur } from "@/lib/types";
import { basculerUtilisateur } from "../../actions";
import { reinitialiserDoubleAuth } from "../../actions-compte";
import { ICONES_SECURITE } from "@/lib/icones";
import { FormulaireUtilisateur } from "./formulaire-utilisateur";
import { EnTetePage } from "@/components/en-tete-page";

export const metadata: Metadata = { title: "Utilisateurs" };

export default function Utilisateurs() {
  return (
    <>
      <EnTetePage
        rubrique="/admin/utilisateurs"
        titre="Comptes de l'équipe"
      />
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Contenu />
      </Suspense>
    </>
  );
}

async function Contenu() {
  const [reponse, moi] = await Promise.all([apiAdmin("/api/admin/utilisateurs"), utilisateurConnecte()]);
  if (reponse.status === 403) return <p className="mt-6">Seul un administrateur gère les comptes.</p>;
  const utilisateurs = (await reponse.json()) as Utilisateur[];

  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_380px]">
      <div className="overflow-x-auto rounded-xl bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Nom</th>
              <th scope="col" className="px-4 py-3">Rôle</th>
              <th scope="col" className="px-4 py-3">Dernière connexion</th>
              <th scope="col" className="px-4 py-3">Double authentification</th>
              <th scope="col" className="px-4 py-3">Compte</th>
            </tr>
          </thead>
          <tbody>
            {utilisateurs.map((u) => (
              <tr key={u.id} className="border-b border-border last:border-0">
                <td className="px-4 py-3">
                  <p className="font-semibold">{u.nom_complet}</p>
                  <p className="text-ink-muted">{u.email}</p>
                </td>
                <td className="px-4 py-3">{u.role}</td>
                <td className="px-4 py-3">{u.derniere_connexion ? formatDate(u.derniere_connexion) : "Jamais"}</td>
                <td className="px-4 py-3">
                  <DoubleAuth u={u} moi={moi.id} />
                </td>
                <td className="px-4 py-3">
                  {u.id === moi.id ? (
                    <span className="text-ink-muted">Vous</span>
                  ) : (
                    <form action={basculerUtilisateur} className="flex items-center gap-3">
                      <input type="hidden" name="id" value={u.id} />
                      <input type="hidden" name="actif" value={String(!u.actif)} />
                      <span className={u.actif ? "font-semibold text-success" : "font-semibold text-danger"}>{u.actif ? "Actif" : "Désactivé"}</span>
                      <button type="submit" className={classesBouton("secondaire", true)}>
                        {u.actif ? "Désactiver" : "Réactiver"}
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section className="rounded-xl bg-white p-6">
        <h2 className="text-lg font-semibold">Nouveau compte</h2>
        <div className="mt-4">
          <FormulaireUtilisateur />
        </div>
      </section>
    </div>
  );
}

/** Le mot d'abord, l'icône en renfort ; réinitialiser : jamais pour soi-même (D-034). */
function DoubleAuth({ u, moi }: { u: Utilisateur; moi: number }) {
  if (u.role === "client") return <span className="text-ink-muted">—</span>;
  if (!u.double_authentification) {
    const Icone = ICONES_SECURITE["connexion.echec"];
    return (
      <span className="inline-flex items-center gap-1 font-semibold text-danger">
        <Icone aria-hidden className="size-4" />
        Non activée
      </span>
    );
  }
  const Icone = ICONES_SECURITE["double_auth.activee"];
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="inline-flex items-center gap-1 font-semibold text-success">
        <Icone aria-hidden className="size-4" />
        Activée
      </span>
      {u.id !== moi && (
        <form action={reinitialiserDoubleAuth}>
          <input type="hidden" name="id" value={u.id} />
          <button
            type="submit"
            className={classesBouton("secondaire", true)}
            title="Téléphone et codes de secours perdus : efface la double authentification et ferme ses sessions"
          >
            Réinitialiser
          </button>
        </form>
      )}
    </div>
  );
}
