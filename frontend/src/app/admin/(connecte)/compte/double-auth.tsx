"use client";

import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { Champ, Message } from "@/components/ui/champ";
import { classesBouton } from "@/components/ui/classes";
import { sansReinitialiser } from "@/components/ui/formulaire";
import type { EtatDoubleAuth, EtatFormulaire } from "@/lib/types";
import { activerDoubleAuth, desactiverDoubleAuth, preparerDoubleAuth, regenererCodes } from "../../actions-compte";

/** Désactivée : afficher le QR code, puis confirmer avec un premier code. */
export function ActivationDoubleAuth() {
  const [preparation, preparer, enPreparation] = useActionState<EtatDoubleAuth, FormData>(preparerDoubleAuth, {});
  const [activation, activer, enActivation] = useActionState<EtatDoubleAuth, FormData>(activerDoubleAuth, preparation);

  if (activation.codes) return <CodesSecours codes={activation.codes} titre="Double authentification activée." />;
  // Après une erreur d'activation, l'état d'activation garde le QR code
  const etape = activation.qr ? activation : preparation;
  if (!etape.qr) {
    return (
      <form action={preparer}>
        <Message erreur={preparation.erreur} />
        <button type="submit" disabled={enPreparation} className={classesBouton("primaire")}>
          {enPreparation ? "Préparation…" : "Activer la double authentification"}
        </button>
      </form>
    );
  }
  return (
    <ol className="space-y-6">
      <li>
        <p className="font-semibold">1. Installez une application d&apos;authentification sur votre téléphone</p>
        <p className="text-sm text-ink-muted">
          Google Authenticator, Microsoft Authenticator, 2FAS ou Aegis : gratuites, elles fonctionnent sans connexion
          Internet.
        </p>
      </li>
      <li>
        <p className="font-semibold">2. Dans l&apos;application, ajoutez un compte en scannant ce QR code</p>
        {/* eslint-disable-next-line @next/next/no-img-element -- image data: générée, rien à optimiser */}
        <img src={etape.qr} alt="QR code à scanner avec l'application d'authentification" width={200} height={200} className="mt-3 rounded-lg border border-border" />
        <p className="mt-2 text-sm text-ink-muted">
          Impossible de scanner ? Saisissez cette clé dans l&apos;application :{" "}
          <code className="rounded bg-creme px-2 py-1 font-mono text-ink">{etape.secret}</code>
        </p>
      </li>
      <li>
        <p className="font-semibold">3. Saisissez le code à 6 chiffres affiché par l&apos;application</p>
        <form action={activer} onSubmit={sansReinitialiser(activer)} className="mt-3 flex max-w-sm flex-col gap-3">
          <Message erreur={activation.erreur} />
          <Champ libelle="Code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required />
          <button type="submit" disabled={enActivation} className={classesBouton("primaire")}>
            {enActivation ? "Vérification…" : "Confirmer et activer"}
          </button>
        </form>
      </li>
    </ol>
  );
}

/** Activée : codes de secours et désactivation. */
export function GestionDoubleAuth({ codesRestants }: { codesRestants: number }) {
  const [nouveaux, regenerer, enRegeneration] = useActionState<EtatDoubleAuth, FormData>(regenererCodes, {});
  const [desactivation, desactiver, enDesactivation] = useActionState<EtatFormulaire, FormData>(desactiverDoubleAuth, {});
  if (nouveaux.codes) return <CodesSecours codes={nouveaux.codes} titre="Nouveaux codes générés : les anciens ne fonctionnent plus." />;
  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-semibold">Codes de secours</h3>
        <p className={`text-sm ${codesRestants <= 3 ? "font-semibold text-danger" : "text-ink-muted"}`}>
          {codesRestants} code{codesRestants > 1 ? "s" : ""} de secours restant{codesRestants > 1 ? "s" : ""} sur 10.
          {codesRestants <= 3 && " Générez-en de nouveaux."}
        </p>
        <form action={regenerer} onSubmit={sansReinitialiser(regenerer)} className="mt-3 flex max-w-sm flex-col gap-3">
          <Message erreur={nouveaux.erreur} />
          <Champ libelle="Code actuel de l'application" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={20} required />
          <button type="submit" disabled={enRegeneration} className={classesBouton("secondaire")}>
            {enRegeneration ? "Génération…" : "Générer de nouveaux codes de secours"}
          </button>
        </form>
      </div>
      <details className="rounded-lg border border-border p-4">
        <summary className="cursor-pointer font-semibold">Désactiver la double authentification</summary>
        <p className="mt-2 text-sm text-ink-muted">Pour vérifier que c&apos;est bien vous : votre mot de passe et un code.</p>
        <form action={desactiver} onSubmit={sansReinitialiser(desactiver)} className="mt-3 flex max-w-sm flex-col gap-3">
          <Message erreur={desactivation.erreur} />
          <Champ libelle="Mot de passe" name="mot_de_passe" type="password" autoComplete="current-password" required />
          <Champ libelle="Code de l'application ou code de secours" name="code" autoComplete="one-time-code" maxLength={20} required />
          <button type="submit" disabled={enDesactivation} className={classesBouton("danger")}>
            {enDesactivation ? "Désactivation…" : "Désactiver"}
          </button>
        </form>
      </details>
    </div>
  );
}

/** Montrés UNE fois : l'API n'en garde que l'empreinte. */
function CodesSecours({ codes, titre }: { codes: string[]; titre: string }) {
  const router = useRouter();
  return (
    <div role="status" data-codes-secours>
      <p className="font-semibold text-success">{titre}</p>
      <p className="mt-2">
        Voici vos <strong>10 codes de secours</strong>. Chacun permet de vous connecter <strong>une fois</strong> sans
        votre téléphone (perdu, en panne). Notez-les sur papier ou dans un gestionnaire de mots de passe :{" "}
        <strong>ils ne seront plus jamais affichés.</strong>
      </p>
      <ul className="mt-4 grid max-w-md grid-cols-2 gap-2 font-mono text-lg">
        {codes.map((c) => (
          <li key={c} className="rounded-lg bg-creme px-3 py-2 text-center">
            {c}
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => router.refresh()} className={`${classesBouton("primaire")} mt-6`}>
        J&apos;ai noté mes codes
      </button>
    </div>
  );
}
