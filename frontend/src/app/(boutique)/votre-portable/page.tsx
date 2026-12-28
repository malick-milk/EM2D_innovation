import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { classesBouton } from "@/components/ui/classes";
import { estComplet, lireReponses, QUESTIONS } from "@/lib/guide-portable";
import { ICONES } from "@/lib/icones";
import { DefilementAuto } from "./formulaire-question";
import { Progression, Question } from "./question";
import { Resultats } from "./resultats";

export const metadata: Metadata = {
  title: "Votre portable",
  description:
    "Garantie 2 ans sur tous les ordinateurs PC et Mac neufs. Trouvez l'ordinateur portable idéal en 5 étapes : état, système, usage, budget, mobilité.",
};

const LIEN_TOUS = "/boutique?categorie=ordinateurs-portables";

/**
 * « Votre portable » (D-039) : une page dédiée, sans la colonne des catégories de la
 * boutique. Le hero est statique (prérendu) ; le guide dépend de l'adresse
 * (?etat=neuf&systeme=pc…) et s'affiche donc sous <Suspense> (D-008).
 */
export default function VotrePortable({ searchParams }: PageProps<"/votre-portable">) {
  return (
    <>
      <Hero />
      <section id="guide" aria-labelledby="titre-guide" className="mx-auto w-full max-w-[1200px] scroll-mt-4 px-4 py-12 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold tracking-wide text-orange-700 uppercase">Le guide EM2D</p>
          <h2 id="titre-guide" className="mt-2 text-2xl font-bold sm:text-3xl">
            Trouvez l&apos;ordinateur portable idéal en 5 étapes
          </h2>
          <p className="mt-3 text-ink-muted">
            Répondez à cinq questions simples : nous vous montrons les ordinateurs en stock qui correspondent à votre usage et à
            votre budget, du plus adapté au moins adapté. Moins d&apos;une minute, sans inscription.
          </p>
        </div>
        <Suspense fallback={<p className="mt-8 text-ink-muted">Chargement du guide…</p>}>
          <Guide searchParams={searchParams} />
        </Suspense>
      </section>
      <section aria-label="Tous les ordinateurs portables" className="mx-auto w-full max-w-[1200px] px-4 pb-16 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-white p-6 sm:flex-row sm:items-center">
          <p className="flex items-center gap-3 font-semibold">
            <ICONES.portable aria-hidden className="size-6 shrink-0 text-orange-700" />
            Vous savez déjà ce qu&apos;il vous faut ?
          </p>
          <Link href={LIEN_TOUS} className={classesBouton("secondaire")}>
            Voir tous les ordinateurs portables
          </Link>
        </div>
      </section>
    </>
  );
}

async function Guide({ searchParams }: { searchParams: PageProps<"/votre-portable">["searchParams"] }) {
  const reponses = lireReponses(await searchParams);
  // Les questions s'affichent jusqu'à la première sans réponse ; toutes, puis les
  // résultats, quand les cinq sont remplies.
  const premiereVide = QUESTIONS.findIndex((q) => reponses[q.cle] === undefined);
  const affichees = premiereVide === -1 ? QUESTIONS.length : premiereVide + 1;
  const cible = premiereVide === -1 ? "resultats" : `q-${QUESTIONS[premiereVide].cle}`;
  return (
    <>
      <Progression actuelle={premiereVide} reponses={reponses} />
      <div className="mt-8 space-y-6">
        {QUESTIONS.slice(0, affichees).map((q, i) => (
          <Question key={q.cle} index={i} reponses={reponses} />
        ))}
      </div>
      {estComplet(reponses) && <Resultats reponses={reponses} />}
      <DefilementAuto key={cible} cible={cible} />
    </>
  );
}

const ENGAGEMENTS = [
  { icone: ICONES.garantie, texte: "Garantie 2 ans sur le neuf" },
  { icone: ICONES.conseil, texte: "Conseil gratuit avant achat" },
  { icone: ICONES.paiement, texte: "Paiement à la livraison, Wave, Orange Money" },
];

function Hero() {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 pt-6 sm:px-6">
      <section aria-labelledby="titre-hero" className="relative overflow-hidden rounded-3xl bg-brun px-6 py-10 text-white sm:px-12 sm:py-16">
        <div aria-hidden className="absolute -top-24 -right-24 size-96 rounded-full bg-brun-800" />
        <div className="relative grid items-center gap-10 lg:grid-cols-[1fr_auto]">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full bg-sable px-3 py-1 text-xs font-semibold tracking-wide text-brun uppercase">
              <ICONES.portable aria-hidden className="size-4" />
              Votre portable
            </p>
            <h1 id="titre-hero" className="mt-5 text-3xl leading-tight font-bold sm:text-5xl">
              Garantie <span className="text-orange-clair">2 ans</span> sur tous les ordinateurs PC et Mac neufs
            </h1>
            <p className="mt-5 text-lg text-white/80">Choisis, testés et conseillés par nos techniciens, livrés à Dakar et dans les régions.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#guide" className={classesBouton("primaire")}>
                Trouver mon ordinateur
              </a>
              <Link href={LIEN_TOUS} className="inline-flex min-h-11 items-center rounded-full bg-white px-6 font-semibold text-brun transition-colors hover:bg-orange-100">
                Voir tous les modèles
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/80">
              {ENGAGEMENTS.map(({ icone: Icone, texte }) => (
                <li key={texte} className="flex items-center gap-2">
                  <Icone aria-hidden className="size-4 text-orange-clair" />
                  {texte}
                </li>
              ))}
            </ul>
          </div>
          {/* Visuel en icônes (pas de photo à maintenir) : un ordinateur et le macaron « 2 ans » */}
          <div aria-hidden className="relative mx-auto hidden size-72 items-center justify-center lg:flex">
            <ICONES.portable strokeWidth={0.9} className="size-72 text-orange-clair/90" />
            <div className="absolute -top-2 -right-4 flex size-32 flex-col items-center justify-center rounded-full bg-orange-700 shadow-2xl ring-8 ring-brun">
              <ICONES.garantie className="size-8" />
              <span className="mt-1 text-3xl leading-none font-bold">2 ans</span>
              <span className="text-xs font-semibold tracking-wide uppercase">garantie</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
