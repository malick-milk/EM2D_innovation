import type { Metadata } from "next";
import { Suspense } from "react";
import { EnTetePage } from "@/components/en-tete-page";
import { ICONES_SECURITE } from "@/lib/icones";
import { apiAdminJson, utilisateurConnecte } from "@/lib/session";
import type { StatutDoubleAuth } from "@/lib/types";
import { ActivationDoubleAuth, GestionDoubleAuth } from "./double-auth";

export const metadata: Metadata = { title: "Mon compte" };

export default function PageCompte() {
  return (
    <>
      <EnTetePage
        rubrique="/admin/compte"
        titre="Mon compte"
        description="Votre profil et la protection de votre accès au back-office."
      />
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Contenu />
      </Suspense>
    </>
  );
}

async function Contenu() {
  const [moi, statut] = await Promise.all([
    utilisateurConnecte(),
    apiAdminJson<StatutDoubleAuth>("/api/auth/double-authentification"),
  ]);
  const Icone = statut.active ? ICONES_SECURITE["double_auth.activee"] : ICONES_SECURITE["connexion.echec"];
  return (
    <div className="mt-6 grid max-w-3xl gap-6">
      <section className="rounded-xl bg-white p-6">
        <h2 className="text-lg font-semibold">Profil</h2>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
          <dt className="text-ink-muted">Nom</dt>
          <dd>{moi.nom_complet}</dd>
          <dt className="text-ink-muted">E-mail</dt>
          <dd>{moi.email}</dd>
          <dt className="text-ink-muted">Rôle</dt>
          <dd className="capitalize">{moi.role}</dd>
        </dl>
      </section>

      {/* group : pendant l'affichage des codes de secours, l'ancien statut (calculé côté serveur
          avant l'activation) est masqué en CSS, sans rafraîchir la page qui les effacerait. */}
      <section className="group rounded-xl bg-white p-6" aria-labelledby="titre-double-auth">
        <h2 id="titre-double-auth" className="text-lg font-semibold">
          Double authentification
        </h2>
        <p className={`mt-2 inline-flex items-center gap-2 font-semibold group-has-data-codes-secours:hidden ${statut.active ? "text-success" : "text-danger"}`}>
          <Icone aria-hidden className="size-5" />
          {statut.active ? "Activée" : "Désactivée"}
        </p>
        <p className="mt-2 text-ink-muted group-has-data-codes-secours:hidden">
          {statut.active
            ? "À chaque connexion, le back-office vous demande le code à 6 chiffres de votre application, en plus du mot de passe."
            : "Aujourd'hui, votre mot de passe suffit pour entrer dans le back-office. S'il est volé (faux e-mail, site piraté où vous l'avez réutilisé), quelqu'un peut voir les clients, les factures et les finances. Avec la double authentification, il lui faudrait aussi votre téléphone."}
        </p>
        <div className="mt-4">
          {statut.active ? <GestionDoubleAuth codesRestants={statut.codes_restants} /> : <ActivationDoubleAuth />}
        </div>
      </section>
    </div>
  );
}
