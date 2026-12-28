import Link from "next/link";
import { Disponibilite } from "@/components/disponibilite";
import { classesBouton } from "@/components/ui/classes";
import { VisuelProduit } from "@/components/visuel-produit";
import { lireGuidePortable } from "@/lib/api";
import { formatMontant } from "@/lib/format";
import { choixDe, formatPoids, LIBELLES_SYSTEME, QUESTIONS } from "@/lib/guide-portable";
import { ICONES } from "@/lib/icones";
import type { ReponsesGuide, ResultatGuide } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Résultats du guide : les portables en stock, classés par l'API (D-039). */
export async function Resultats({ reponses }: { reponses: ReponsesGuide }) {
  const resultats = await lireGuidePortable(reponses);
  const parfaits = resultats?.filter((r) => r.score === QUESTIONS.length).length ?? 0;

  let titre: string;
  let sousTitre: string | undefined;
  if (resultats === null) {
    titre = "Le catalogue est momentanément indisponible";
    sousTitre = "Réessayez dans un instant, ou demandez conseil à nos techniciens.";
  } else if (resultats.length === 0) {
    titre = "Aucun ordinateur portable en stock pour le moment";
    sousTitre = "Nos techniciens peuvent vous en proposer un selon vos réponses.";
  } else if (parfaits > 0) {
    titre = `${parfaits} ordinateur${parfaits > 1 ? "s correspondent" : " correspond"} à tous vos critères`;
    if (resultats.length > parfaits) sousTitre = "Suivis des plus proches, du plus adapté au moins adapté.";
  } else {
    titre = "Aucun ordinateur ne remplit tous vos critères";
    sousTitre = "Voici les plus proches, du plus adapté au moins adapté.";
  }

  return (
    <div id="resultats" className="mt-10 scroll-mt-6">
      <div className="rounded-2xl bg-white p-5 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-orange-700">Vos résultats</p>
            {/* role=status : annoncé par les lecteurs d'écran à l'arrivée sur les résultats */}
            <h3 role="status" data-titre tabIndex={-1} className="mt-1 text-xl font-bold outline-none sm:text-2xl">
              {titre}
            </h3>
            {sousTitre && <p className="mt-1 text-ink-muted">{sousTitre}</p>}
          </div>
          <Link href="/votre-portable#guide" className={classesBouton("secondaire")}>
            <ICONES.annuler aria-hidden className="size-4" />
            Recommencer
          </Link>
        </div>
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Vos réponses, modifiables">
          {QUESTIONS.map((q) => (
            <li key={q.cle}>
              <a
                href={`#q-${q.cle}`}
                className="inline-flex items-center gap-2 rounded-full bg-creme px-3 py-1.5 text-sm transition-colors hover:bg-orange-100"
              >
                <span className="text-ink-muted">{q.etiquette} :</span>
                <span className="font-semibold">{choixDe(q.cle, reponses[q.cle])?.titre}</span>
                <ICONES.modifier aria-hidden className="size-3.5 text-orange-700" />
                <span className="sr-only">(modifier)</span>
              </a>
            </li>
          ))}
        </ul>
      </div>

      {resultats && resultats.length > 0 && (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {resultats.map((r, i) => (
            <CarteResultat key={r.produit.id} resultat={r} reponses={reponses} conseil={i === 0 && r.score >= QUESTIONS.length - 1} />
          ))}
        </ul>
      )}

      <div className="mt-6 flex flex-col items-start gap-4 rounded-2xl bg-orange-100 p-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-3 font-semibold">
          <ICONES.conseil aria-hidden className="size-6 shrink-0 text-orange-700" />
          Un doute ? Nos techniciens vous conseillent gratuitement avant l&apos;achat.
        </p>
        <Link href="/contact?sujet=produit" className={classesBouton("primaire")}>
          Être conseillé
        </Link>
      </div>
    </div>
  );
}

type Ligne = { cle: keyof ReponsesGuide; rempli: boolean; texte: string };

/** Une ligne par critère, rempli ou non : le client voit POURQUOI ce portable est proposé. */
function lignes({ fiche, criteres }: ResultatGuide, reponses: ReponsesGuide): Ligne[] {
  const usage = choixDe("usage", reponses.usage)?.titre;
  const mesures = [
    fiche.poids_kg && formatPoids(fiche.poids_kg),
    fiche.autonomie_h && `${fiche.autonomie_h} h d'autonomie`,
  ].filter(Boolean);
  let mobilite = mesures.join(", ");
  if (!mobilite) mobilite = reponses.mobilite === "bureau" ? "Pour un usage au bureau" : "Poids non communiqué";
  else if (criteres.mobilite && reponses.mobilite === "quotidien") mobilite = `Léger : ${mobilite}`;
  else if (!criteres.mobilite) mobilite = `Plus lourd : ${mobilite}`;

  return [
    {
      cle: "etat",
      rempli: criteres.etat,
      texte: fiche.etat === "neuf" ? "Neuf, garantie 2 ans" : "Reconditionné par nos techniciens",
    },
    { cle: "systeme", rempli: criteres.systeme, texte: LIBELLES_SYSTEME[fiche.systeme] },
    {
      cle: "usage",
      rempli: criteres.usage,
      texte: `${criteres.usage ? "Adapté" : "Moins adapté"} : ${usage}`,
    },
    {
      cle: "budget",
      rempli: criteres.budget,
      texte: criteres.budget ? "Dans votre budget" : "Au-dessus de votre budget",
    },
    { cle: "mobilite", rempli: criteres.mobilite, texte: mobilite },
  ];
}

function CarteResultat({ resultat, reponses, conseil }: { resultat: ResultatGuide; reponses: ReponsesGuide; conseil: boolean }) {
  const { produit, fiche, score } = resultat;
  return (
    <li className={cn("group relative flex flex-col overflow-hidden rounded-2xl border-2 bg-white", conseil ? "border-orange-700" : "border-transparent")}>
      <div className="relative">
        <VisuelProduit image={produit.image} categorie={produit.categorie.slug} className="aspect-[4/3]" />
        {conseil && (
          <span className="absolute top-3 left-3 rounded-full bg-orange-700 px-3 py-1 text-xs font-bold text-white uppercase">Notre conseil</span>
        )}
        <span className="absolute top-3 right-3 rounded-full bg-white px-3 py-1 text-xs font-semibold shadow-sm">
          {fiche.etat === "neuf" ? "Neuf" : "Reconditionné"}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className={cn("text-sm font-semibold", score === QUESTIONS.length ? "text-success" : "text-ink-muted")}>
          Correspond à {score} critère{score > 1 && "s"} sur {QUESTIONS.length}
        </p>
        <h4 className="mt-2 leading-snug font-bold">
          {/* Le lien couvre toute la carte (after:absolute), comme la carte produit */}
          <Link href={`/produits/${produit.slug}`} className="after:absolute after:inset-0 group-hover:text-orange-700">
            {produit.nom}
          </Link>
        </h4>
        <ul className="mt-3 space-y-1.5 text-sm">
          {lignes(resultat, reponses).map((l) => (
            <li key={l.cle} className={cn("flex items-start gap-2", l.rempli ? "text-brun" : "text-ink-muted")}>
              {l.rempli ? (
                <ICONES.critereRempli aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
              ) : (
                <ICONES.critereManquant aria-hidden className="mt-0.5 size-4 shrink-0" />
              )}
              <span>
                {/* L'état ne repose jamais sur la couleur seule : il est dit en toutes lettres */}
                <span className="sr-only">{l.rempli ? "Critère rempli : " : "Critère non rempli : "}</span>
                {l.texte}
              </span>
            </li>
          ))}
        </ul>
        <Disponibilite etat={produit.disponibilite} restant={produit.stock_restant} className="mt-4" compact />
        <p className="mt-auto pt-4 text-2xl font-bold tabular-nums">
          {formatMontant(produit.prix_ttc)} <span className="text-base font-semibold">FCFA</span>
        </p>
        <span aria-hidden className={cn(classesBouton("primaire"), "mt-4 w-full")}>
          Voir le produit
        </span>
      </div>
    </li>
  );
}
