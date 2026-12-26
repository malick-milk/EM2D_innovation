import Link from "next/link";
import { classesBouton } from "@/components/ui/classes";
import { type Choix, lienGuide, QUESTIONS, type ReponsesPartielles } from "@/lib/guide-portable";
import { ICONES } from "@/lib/icones";
import { cn } from "@/lib/utils";

/**
 * Une question du guide : un simple formulaire GET, rendu par le serveur (D-039).
 *
 * « Suivant » envoie le formulaire : le navigateur ouvre /votre-portable?etat=neuf&…
 * et le serveur affiche la question suivante. Les réponses déjà données voyagent dans
 * des champs cachés. Aucun état React, aucun code envoyé au navigateur pour le guide :
 * le bouton « retour » du navigateur fonctionne et l'adresse des résultats peut
 * s'envoyer par WhatsApp.
 *
 * Limite connue (D-039) : comme toute partie sous <Suspense>, le guide arrive « en
 * streaming » et c'est un petit script de Next.js qui le met en place. Navigateur
 * sans JavaScript : il reste caché, comme les produits de /boutique.
 */
export function Etape({ index, reponses }: { index: number; reponses: ReponsesPartielles }) {
  const question = QUESTIONS[index];
  const numero = index + 1;
  const derniere = numero === QUESTIONS.length;
  const colonnes = { 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 5: "lg:grid-cols-5" }[question.choix.length];

  return (
    <div>
      <Progression actuelle={index} reponses={reponses} />
      {/* #guide dans l'action : après l'envoi, la page s'ouvre sur le guide, pas sur le hero */}
      <form action="/votre-portable#guide" method="get" className="mt-8 rounded-2xl bg-white p-5 sm:p-8">
        {QUESTIONS.filter((q) => q.cle !== question.cle && reponses[q.cle]).map((q) => (
          <input key={q.cle} type="hidden" name={q.cle} value={reponses[q.cle]} />
        ))}
        {/* fieldset + aria-labelledby : le lecteur d'écran annonce la question avec chaque réponse */}
        <fieldset aria-labelledby="titre-question" aria-describedby="aide-question">
          <p className="text-sm font-semibold text-orange-700">
            Question {numero} sur {QUESTIONS.length}
          </p>
          <h3 id="titre-question" className="mt-1 text-xl font-bold sm:text-2xl">
            {question.titre}
          </h3>
          <p id="aide-question" className="mt-2 max-w-2xl text-ink-muted">
            {question.aide}
          </p>
          <div className={cn("mt-6 grid grid-cols-2 gap-3 sm:gap-4", colonnes)}>
            {question.choix.map((choix) => (
              <CarteChoix key={choix.valeur} nom={question.cle} choix={choix} coche={reponses[question.cle] === choix.valeur} />
            ))}
          </div>
        </fieldset>
        <div className="mt-8 flex items-center justify-between gap-3 border-t border-border pt-6">
          {index > 0 ? (
            <Link href={lienGuide(reponses, QUESTIONS[index - 1].cle)} className={classesBouton("secondaire")}>
              <ICONES.retour aria-hidden className="size-4" />
              Précédent
            </Link>
          ) : (
            <span />
          )}
          <button type="submit" className={classesBouton("primaire")}>
            {derniere ? "Voir mes ordinateurs" : "Suivant"}
            <ICONES.voirPlus aria-hidden className="size-4" />
          </button>
        </div>
      </form>
    </div>
  );
}

/**
 * Une réponse illustrée, comme une carte produit. C'est un vrai bouton radio (caché
 * visuellement mais focalisable : flèches du clavier, lecteurs d'écran). Le style
 * « choisi » vient du CSS seul : has-checked: (la carte CONTIENT un radio coché),
 * sans une ligne de JavaScript.
 */
function CarteChoix({ nom, choix, coche }: { nom: string; choix: Choix; coche: boolean }) {
  const Icone = choix.icone;
  return (
    <label
      className={cn(
        "group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border-2 border-border bg-white transition-shadow hover:shadow-lg",
        "has-checked:border-orange-700 has-checked:shadow-lg",
        "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-orange-700",
      )}
    >
      {/* required : impossible de passer à la suite sans répondre (le navigateur le dit) */}
      <input type="radio" name={nom} value={choix.valeur} defaultChecked={coche} required className="sr-only" />
      <span aria-hidden className={cn("flex aspect-[4/3] items-center justify-center", choix.fond)}>
        <Icone strokeWidth={1.25} className={cn("size-14 sm:size-20", choix.accent)} />
      </span>
      <span className="flex flex-1 flex-col p-3 sm:p-4">
        <span className="leading-snug font-bold">{choix.titre}</span>
        <span className="mt-1 text-sm text-ink-muted">{choix.texte}</span>
      </span>
      <span
        aria-hidden
        className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-full border-2 border-border bg-white text-white sm:top-3 sm:right-3 group-has-checked:border-orange-700 group-has-checked:bg-orange-700"
      >
        <ICONES.ajoute className="size-4 opacity-0 group-has-checked:opacity-100" />
      </span>
    </label>
  );
}

function Progression({ actuelle, reponses }: { actuelle: number; reponses: ReponsesPartielles }) {
  return (
    <ol className="mt-8 grid grid-cols-5 gap-2" aria-label="Étapes du guide">
      {QUESTIONS.map((q, i) => {
        const faite = i !== actuelle && reponses[q.cle] !== undefined;
        const enCours = i === actuelle;
        const contenu = (
          <>
            <span aria-hidden className={cn("block h-1.5 rounded-full", faite || enCours ? "bg-orange-700" : "bg-border")} />
            <span className={cn("mt-2 flex items-center gap-1.5 text-sm", enCours ? "font-bold text-brun" : faite ? "text-brun" : "text-ink-muted")}>
              <span
                aria-hidden
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                  faite ? "bg-orange-700 text-white" : enCours ? "bg-brun text-white" : "bg-border text-ink-muted",
                )}
              >
                {faite ? <ICONES.ajoute className="size-3" /> : i + 1}
              </span>
              {/* Sur téléphone, seul le numéro se voit ; le mot reste lu par les lecteurs d'écran */}
              <span className="max-sm:sr-only">{q.etiquette}</span>
              {faite && <span className="sr-only"> : répondu</span>}
            </span>
          </>
        );
        return (
          <li key={q.cle} aria-current={enCours ? "step" : undefined}>
            {/* Une étape déjà répondue se rouvre d'un clic */}
            {faite ? (
              <Link href={lienGuide(reponses, q.cle)} className="block rounded hover:opacity-80">
                {contenu}
              </Link>
            ) : (
              contenu
            )}
          </li>
        );
      })}
    </ol>
  );
}
