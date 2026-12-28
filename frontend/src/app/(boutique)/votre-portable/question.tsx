import { QUESTIONS, type Choix, type ReponsesPartielles } from "@/lib/guide-portable";
import { ICONES } from "@/lib/icones";
import { cn } from "@/lib/utils";
import { FormulaireQuestion } from "./formulaire-question";

/**
 * Une question du guide (D-039). Les questions s'empilent : celles déjà répondues
 * restent affichées au-dessus (réponse cochée, modifiable d'un clic), la suivante
 * apparaît dessous. Pas de bouton « Suivant » : choisir suffit.
 *
 * Chaque question est son propre formulaire GET. Les AUTRES réponses voyagent en
 * champs cachés : changer la question 1 alors que les 5 sont remplies garde les 4
 * autres, et les résultats se recalculent aussitôt.
 */
export function Question({ index, reponses }: { index: number; reponses: ReponsesPartielles }) {
  const question = QUESTIONS[index];
  const repondue = reponses[question.cle] !== undefined;
  const colonnes = { 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 5: "lg:grid-cols-5" }[question.choix.length];

  return (
    <section id={`q-${question.cle}`} aria-labelledby={`titre-${question.cle}`} className="scroll-mt-6">
      <FormulaireQuestion className="rounded-2xl bg-white p-5 sm:p-8">
        {QUESTIONS.filter((q) => q.cle !== question.cle && reponses[q.cle]).map((q) => (
          <input key={q.cle} type="hidden" name={q.cle} value={reponses[q.cle]} />
        ))}
        {/* fieldset + aria-labelledby : le lecteur d'écran annonce la question avec chaque réponse */}
        <fieldset aria-labelledby={`titre-${question.cle}`} aria-describedby={`aide-${question.cle}`}>
          <p className={cn("flex flex-wrap items-center gap-x-1.5 text-sm font-semibold", repondue ? "text-success" : "text-orange-700")}>
            {repondue && <ICONES.ajoute aria-hidden className="size-4" />}
            Question {index + 1} sur {QUESTIONS.length}
            {/* Sur téléphone, l'aide passe à la ligne au lieu de se couper en deux colonnes */}
            {repondue && (
              <span className="font-normal text-ink-muted max-sm:basis-full">
                <span className="max-sm:hidden">· </span>cliquez sur une autre réponse pour la changer
              </span>
            )}
          </p>
          {/* tabIndex -1 + data-titre : DefilementAuto y place le focus quand la question apparaît */}
          <h3 id={`titre-${question.cle}`} data-titre tabIndex={-1} className="mt-1 text-xl font-bold outline-none sm:text-2xl">
            {question.titre}
          </h3>
          <p id={`aide-${question.cle}`} className="mt-2 max-w-2xl text-ink-muted">
            {question.aide}
          </p>
          <div className={cn("mt-6 grid grid-cols-2 gap-3 sm:gap-4", colonnes)}>
            {question.choix.map((choix) => (
              <CarteChoix key={choix.valeur} nom={question.cle} choix={choix} coche={reponses[question.cle] === choix.valeur} />
            ))}
          </div>
        </fieldset>
      </FormulaireQuestion>
    </section>
  );
}

/**
 * Une réponse illustrée, comme une carte produit. C'est un vrai bouton radio (caché
 * visuellement mais focalisable : flèches du clavier, lecteurs d'écran). Le style
 * « choisi » vient du CSS seul : has-checked: (la carte CONTIENT un radio coché).
 */
function CarteChoix({ nom, choix, coche }: { nom: string; choix: Choix; coche: boolean }) {
  const Icone = choix.icone;
  return (
    <label
      className={cn(
        "group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border-2 border-border bg-white transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-lg",
        "has-checked:border-orange-700 has-checked:shadow-lg",
        "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-orange-700",
      )}
    >
      <input type="radio" name={nom} value={choix.valeur} defaultChecked={coche} required className="sr-only" />
      <span aria-hidden className={cn("flex aspect-[4/3] items-center justify-center", choix.fond)}>
        <Icone strokeWidth={1.25} className={cn("size-14 transition-transform group-hover:scale-110 sm:size-20", choix.accent)} />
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

/** La barre de progression : une étape faite renvoie à sa question, plus haut. */
export function Progression({ actuelle, reponses }: { actuelle: number; reponses: ReponsesPartielles }) {
  return (
    <ol className="mt-8 grid grid-cols-4 gap-2" aria-label="Étapes du guide">
      {QUESTIONS.map((q, i) => {
        const faite = reponses[q.cle] !== undefined;
        const enCours = i === actuelle;
        const contenu = (
          <>
            <span aria-hidden className={cn("block h-1.5 rounded-full transition-colors", faite || enCours ? "bg-orange-700" : "bg-border")} />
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
            {faite ? (
              <a href={`#q-${q.cle}`} className="block rounded hover:opacity-80">
                {contenu}
              </a>
            ) : (
              contenu
            )}
          </li>
        );
      })}
    </ol>
  );
}
