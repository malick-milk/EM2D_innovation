import Link from "next/link";
import { formatPoids, LIBELLES_SYSTEME, USAGES } from "@/lib/guide-portable";
import { ICONES } from "@/lib/icones";
import type { FichePortable } from "@/lib/types";

/**
 * Badge sous le titre d'un portable (D-039). La garantie 2 ans n'est affichée que
 * pour le neuf : c'est la promesse du hero de « Votre portable ».
 */
export function BadgeEtatPortable({ fiche }: { fiche: FichePortable }) {
  if (fiche.etat === "neuf") {
    return (
      <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-orange-100 px-3 py-1 text-sm font-semibold text-orange-700">
        <ICONES.garantie aria-hidden className="size-4" />
        Neuf · Garantie 2 ans
      </p>
    );
  }
  return (
    <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-vert-100 px-3 py-1 text-sm font-semibold text-success">
      <ICONES.ajoute aria-hidden className="size-4" />
      Reconditionné et testé par nos techniciens
    </p>
  );
}

/** Caractéristiques lues par le guide, présentées en liste de définitions. */
export function CaracteristiquesPortable({ fiche }: { fiche: FichePortable }) {
  const usages = USAGES.filter((u) => fiche.usages.includes(u.valeur));
  return (
    <section aria-labelledby="titre-caracteristiques" className="mt-8">
      <h2 id="titre-caracteristiques" className="text-xl font-semibold">
        Caractéristiques
      </h2>
      {/* <dl> : la structure faite pour des paires « nom : valeur » */}
      <dl className="mt-3 grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2">
        <Caracteristique nom="Système" valeur={LIBELLES_SYSTEME[fiche.systeme]} />
        <Caracteristique nom="État" valeur={fiche.etat === "neuf" ? "Neuf, garantie 2 ans" : "Reconditionné"} />
        {fiche.poids_kg && <Caracteristique nom="Poids" valeur={formatPoids(fiche.poids_kg)} />}
        {fiche.autonomie_h && <Caracteristique nom="Autonomie" valeur={`Jusqu'à ${fiche.autonomie_h} h`} />}
        <div className="bg-white px-4 py-3 sm:col-span-2">
          <dt className="text-sm text-ink-muted">Conseillé pour</dt>
          <dd className="mt-1 flex flex-wrap gap-2">
            {usages.map(({ valeur, titre, icone: Icone }) => (
              <span key={valeur} className="inline-flex items-center gap-1.5 rounded-full bg-creme px-3 py-1 text-sm font-semibold">
                <Icone aria-hidden className="size-4 text-orange-700" />
                {titre}
              </span>
            ))}
          </dd>
        </div>
      </dl>
      <p className="mt-3 text-sm text-ink-muted">
        Vous hésitez entre plusieurs modèles ?{" "}
        <Link href="/votre-portable#guide" className="font-semibold text-orange-700 underline underline-offset-4">
          Trouvez le portable idéal en 5 étapes
        </Link>
      </p>
    </section>
  );
}

function Caracteristique({ nom, valeur }: { nom: string; valeur: string }) {
  return (
    <div className="bg-white px-4 py-3">
      <dt className="text-sm text-ink-muted">{nom}</dt>
      <dd className="mt-0.5 font-semibold">{valeur}</dd>
    </div>
  );
}
