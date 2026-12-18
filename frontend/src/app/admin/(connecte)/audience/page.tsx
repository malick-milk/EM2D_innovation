import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EnTetePage } from "@/components/en-tete-page";
import { EtatVide } from "@/components/etat-vide";
import { GraphiqueQuotidien } from "@/components/graphique-quotidien";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { aujourdhuiDakar, formatJour, lirePeriode, parametre } from "@/lib/format";
import { ICONES, ICONES_APPAREIL, ICONES_SOURCE } from "@/lib/icones";
import { apiAdminJson } from "@/lib/session";
import type {
  Audience,
  AppareilVisite,
  EtapeEntonnoir,
  SourceVisite,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { FiltrePeriode } from "../filtre-periode";
import {
  Barres,
  Evolution,
  formater,
  RaccourcisPeriode,
  Tuile,
} from "../indicateurs";

export const metadata: Metadata = { title: "Audience du site" };

const LIBELLES_SOURCE: Record<SourceVisite, string> = {
  direct: "Accès direct",
  moteur: "Moteurs de recherche",
  reseau_social: "Réseaux sociaux",
  site: "Autres sites",
  campagne: "Campagnes (liens marqués)",
  interne: "Navigation interne",
};
const LIBELLES_APPAREIL: Record<AppareilVisite, string> = {
  mobile: "Téléphone",
  tablette: "Tablette",
  ordinateur: "Ordinateur",
};
const LIBELLES_ETAPE: Record<EtapeEntonnoir, string> = {
  visite: "Visites",
  produit: "Ont vu un produit",
  panier: "Ont ajouté au panier",
  commande_page: "Ont ouvert la commande",
  commande: "Ont commandé",
};

const pourcent = (partie: number, total: number) =>
  total ? (partie * 100) / total : 0;

export default function PageAudience({
  searchParams,
}: PageProps<"/admin/audience">) {
  return (
    <>
      <EnTetePage
        rubrique="/admin/audience"
        titre="Audience du site"
        description={
          <>
            Qui visite la boutique, d&apos;où viennent les visiteurs, ce
            qu&apos;ils regardent et où ils s&apos;arrêtent avant
            d&apos;acheter.
          </>
        }
      />
      <Suspense
        fallback={
          <p className="mt-6 text-ink-muted">Calcul de l&apos;audience…</p>
        }
      >
        <Contenu searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenu({
  searchParams,
}: Pick<PageProps<"/admin/audience">, "searchParams">) {
  const params = await searchParams;
  const demande = lirePeriode(parametre(params.debut), parametre(params.fin));
  const a = await apiAdminJson<Audience>(
    `/api/admin/audience?${new URLSearchParams(demande)}`,
  );
  const { periode } = a;
  const visites = Number(a.visites.valeur);

  return (
    <>
      <div className="mt-6">
        <FiltrePeriode debut={periode.debut} fin={periode.fin} />
      </div>
      <RaccourcisPeriode
        base="/admin/audience"
        debut={periode.debut}
        fin={periode.fin}
      />
      <p className="mt-3 text-sm text-ink-muted">
        Du {formatJour(periode.debut)} au {formatJour(periode.fin)} (
        {periode.jours} jours), comparé au{" "}
        {formatJour(periode.precedente_debut)} –{" "}
        {formatJour(periode.precedente_fin)}.
      </p>

      {visites === 0 ? (
        <section className="mt-6 rounded-xl bg-white p-6">
          <EtatVide>
            Aucune visite enregistrée sur cette période. Les visites de
            l&apos;équipe ne sont pas comptées.
          </EtatVide>
        </section>
      ) : (
        <>
          {/* Le chiffre de tête : un seul par vue */}
          <section className="mt-6 rounded-xl bg-brun p-6 text-white">
            <h2 className="text-sm font-semibold text-white/80">
              Visites sur la période
            </h2>
            <p className="mt-1 text-4xl font-bold tabular-nums sm:text-5xl">
              {formater(a.visites.valeur, "entier")}
            </p>
            <Evolution c={a.visites} sombre />
            <p className="mt-3 text-sm text-white/80">
              Une visite = un visiteur un jour donné.{" "}
              {formater(a.pages_vues.valeur, "entier")} pages vues
              {a.taux_rebond !== null && (
                <>
                  , {formater(a.taux_rebond, "pourcent")} des visites
                  s&apos;arrêtent à la première page
                </>
              )}
              .
            </p>
          </section>

          <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Tuile
              libelle="Pages vues"
              icone={ICONES.pagesVues}
              c={a.pages_vues}
              format="entier"
            />
            <Tuile
              libelle="Pages par visite"
              icone={ICONES.pagesParVisite}
              c={a.pages_par_visite}
              format="decimal"
            />
            <Tuile
              libelle="Taux d'ajout au panier"
              icone={ICONES.panierAchat}
              c={a.taux_ajout_panier}
              format="pourcent"
              detail="Visites avec au moins un ajout"
            />
            <Tuile
              libelle="Taux de conversion"
              icone={ICONES.conversion}
              c={a.taux_conversion}
              format="pourcent"
              detail="Visites terminées par une commande"
            />
          </ul>

          <section className="mt-6 rounded-xl bg-white p-6">
            <h2 className="text-lg font-semibold">Visites par jour</h2>
            <p className="mb-4 text-sm text-ink-muted">
              Survolez ou parcourez au clavier pour voir le détail d&apos;un
              jour.
            </p>
            <GraphiqueQuotidien points={a.jours} aujourdhui={aujourdhuiDakar()} />
          </section>

          <div className="mt-6 grid gap-6 lg:grid-cols-[3fr_2fr]">
            <Entonnoir etapes={a.entonnoir} />
            <div className="grid gap-6">
              <section className="rounded-xl bg-white p-6">
                <h2 className="text-lg font-semibold">Appareils</h2>
                <p className="text-sm text-ink-muted">
                  Part des visites, et conversion de chaque appareil.
                </p>
                <Barres
                  format="pourcent"
                  echelle={100}
                  lignes={a.appareils.map((x) => ({
                    nom: LIBELLES_APPAREIL[x.appareil],
                    icone: ICONES_APPAREIL[x.appareil],
                    valeur: pourcent(x.visites, visites),
                    detail: `conversion ${formater(pourcent(x.commandes, x.visites), "pourcent")}`,
                  }))}
                />
              </section>
              <Heures heures={a.heures} />
            </div>
          </div>

          <Sources a={a} />

          <div className="mt-6 grid gap-6 lg:grid-cols-[3fr_2fr]">
            <Produits a={a} />
            <Recherches a={a} />
          </div>
        </>
      )}

      <section className="mt-6 rounded-xl border border-border p-5 text-sm text-ink-muted">
        <h2 className="flex items-center gap-2 font-semibold text-brun">
          <ICONES.succes aria-hidden className="size-4 text-success" />
          Comment c&apos;est mesuré
        </h2>
        <p className="mt-2">
          Sans cookie et sans donnée personnelle : ni adresse IP, ni compte
          client ne sont enregistrés. Un visiteur est reconnu pendant une
          journée par une empreinte anonyme qui change chaque jour ; il est donc
          impossible de le suivre d&apos;un jour à l&apos;autre. Les robots et
          l&apos;équipe EM2D connectée ne sont pas comptés. Les données sont
          effacées après 13 mois.
        </p>
      </section>
    </>
  );
}

/** Du visiteur à l'acheteur : combien franchissent chaque étape, et où l'on perd le plus. */
function Entonnoir({ etapes }: { etapes: Audience["entonnoir"] }) {
  const total = etapes[0]?.visites ?? 0;
  // La plus forte perte entre deux étapes : c'est là qu'il faut agir en premier
  const pertes = etapes
    .slice(1)
    .map((e, i) => 100 - pourcent(e.visites, etapes[i].visites));
  const pire = pertes.indexOf(Math.max(...pertes)) + 1;
  return (
    <section className="rounded-xl bg-white p-6">
      <h2 className="text-lg font-semibold">Parcours d&apos;achat</h2>
      <p className="text-sm text-ink-muted">
        Part des visites qui atteignent chaque étape.
      </p>
      <ol className="mt-4 space-y-3">
        {etapes.map((e, i) => {
          const part = pourcent(e.visites, total);
          return (
            <li key={e.etape}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-semibold">{LIBELLES_ETAPE[e.etape]}</span>
                <span className="tabular-nums">
                  <strong>{formater(e.visites, "entier")}</strong>{" "}
                  <span className="text-ink-muted">
                    · {formater(part, "pourcent")}
                  </span>
                </span>
              </div>
              <div className="mt-1 h-3 rounded-r bg-sable-100">
                {e.visites > 0 && (
                  <div
                    className="h-3 rounded-r bg-serie-1"
                    style={{ width: `${Math.max(1, part)}%` }}
                  />
                )}
              </div>
              {i > 0 && (
                <p
                  className={cn(
                    "mt-1 text-xs",
                    i === pire
                      ? "flex items-center gap-1 font-semibold text-danger"
                      : "text-ink-muted",
                  )}
                >
                  {i === pire && (
                    <ICONES.erreur aria-hidden className="size-3.5" />
                  )}
                  {formater(pertes[i - 1], "pourcent")} perdus depuis
                  l&apos;étape précédente
                  {i === pire && " : la plus forte perte"}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      {total > 0 && (
        // La même information, dite en une phrase : « pour 100 visiteurs… » se retient mieux que 5 pourcentages
        <p className="mt-6 rounded-lg bg-sable-100 p-4 text-sm">
          Pour <strong>100 visites</strong> : {Math.round(pourcent(etapes[1].visites, total))} regardent un produit,{" "}
          {Math.round(pourcent(etapes[2].visites, total))} ajoutent au panier et{" "}
          <strong>{formater(pourcent(etapes[4].visites, total), "decimal")} commandent</strong>.
        </p>
      )}
    </section>
  );
}

function Sources({ a }: { a: Audience }) {
  const visites = Number(a.visites.valeur);
  return (
    <section className="mt-6 rounded-xl bg-white p-6">
      <h2 className="text-lg font-semibold">
        D&apos;où viennent les visiteurs
      </h2>
      <p className="text-sm text-ink-muted">
        Source de la première page de chaque visite.
      </p>
      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[3fr_2fr]">
        <div className="min-w-0">
          <Table>
            <TableCaption className="sr-only">
              Visites, commandes et conversion par source
            </TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>Source</TableHead>
                <TableHead className="text-right">Visites</TableHead>
                <TableHead className="text-right">Part</TableHead>
                <TableHead className="text-right">Commandes</TableHead>
                <TableHead className="text-right">Conversion</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {a.sources.map((s) => {
                const Icone = ICONES_SOURCE[s.source];
                return (
                  <TableRow key={s.source}>
                    <TableCell>
                      <span className="flex items-center gap-2 font-semibold">
                        <Icone
                          aria-hidden
                          className="size-4 shrink-0 text-ink-muted"
                        />
                        {LIBELLES_SOURCE[s.source]}
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formater(s.visites, "entier")}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formater(pourcent(s.visites, visites), "pourcent")}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formater(s.commandes, "entier")}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formater(pourcent(s.commandes, s.visites), "pourcent")}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        {a.referents.length > 0 && (
          <div>
            <h3 className="mt-2 font-semibold">
              Principaux sites et campagnes
            </h3>
            <ul className="mt-2 divide-y divide-border text-sm">
              {a.referents.map((r) => (
                <li
                  key={r.referent}
                  className="flex justify-between gap-3 py-2"
                >
                  <span>
                    {r.referent}{" "}
                    <span className="text-ink-muted">
                      · {LIBELLES_SOURCE[r.source].toLowerCase()}
                    </span>
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formater(r.visites, "entier")}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <p className="mt-4 rounded-lg bg-sable-100 p-3 text-sm">
        Astuce : ajoutez{" "}
        <code className="font-mono text-xs">
          ?utm_source=whatsapp&amp;utm_campaign=promo
        </code>{" "}
        aux liens que vous partagez pour mesurer chaque campagne à part.
      </p>
    </section>
  );
}

/** Pages vues par heure (heure de Dakar) : quand publier une promotion, quand répondre vite. */
function Heures({ heures }: { heures: Audience["heures"] }) {
  const max = Math.max(...heures.map((h) => h.pages_vues), 1);
  const pic = heures.reduce((a, b) => (b.pages_vues > a.pages_vues ? b : a));
  return (
    <section className="rounded-xl bg-white p-6">
      <h2 className="text-lg font-semibold">Heures d&apos;affluence</h2>
      <p className="text-sm text-ink-muted">
        Pages vues par heure. Pic :{" "}
        <strong className="text-brun">
          {pic.heure} h – {pic.heure + 1} h
        </strong>
        .
      </p>
      {/* Colonnes en CSS ; survol ou focus : la valeur s'affiche au-dessus */}
      <ul
        className="mt-6 flex h-40 items-end gap-0.5"
        aria-label="Pages vues par heure"
      >
        {heures.map((h) => (
          <li
            key={h.heure}
            tabIndex={0}
            aria-label={`${h.heure} h : ${formater(h.pages_vues, "entier")} pages vues`}
            className="group relative flex h-full flex-1 items-end outline-none"
          >
            <span
              className={cn(
                "w-full rounded-t-[3px] group-hover:bg-serie-2 group-focus-visible:bg-serie-2",
                h === pic ? "bg-serie-2" : "bg-serie-1",
              )}
              style={{
                height: `${Math.max(h.pages_vues ? 2 : 0, (h.pages_vues / max) * 100)}%`,
              }}
            />
            <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded border border-border bg-white px-2 py-1 text-xs whitespace-nowrap shadow group-hover:block group-focus-visible:block">
              {h.heure} h : <strong>{formater(h.pages_vues, "entier")}</strong>
            </span>
          </li>
        ))}
      </ul>
      <div
        aria-hidden
        className="mt-1 flex justify-between text-xs text-ink-muted"
      >
        <span>0 h</span>
        <span>6 h</span>
        <span>12 h</span>
        <span>18 h</span>
        <span>23 h</span>
      </div>
    </section>
  );
}

function Produits({ a }: { a: Audience }) {
  const vues = a.produits.reduce((t, p) => t + p.vues, 0);
  const ajouts = a.produits.reduce((t, p) => t + p.ajouts, 0);
  const moyenne = pourcent(ajouts, vues);
  return (
    <section className="min-w-0 rounded-xl bg-white p-6">
      <h2 className="text-lg font-semibold">Produits les plus consultés</h2>
      <p className="text-sm text-ink-muted">
        Taux d&apos;ajout moyen : {formater(moyenne, "pourcent")}. Un produit
        très vu mais peu ajouté mérite un œil sur son prix, ses photos ou sa
        description.
      </p>
      <Table>
        <TableCaption className="sr-only">
          Produits les plus vus, ajouts au panier et taux d&apos;ajout
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Produit</TableHead>
            <TableHead className="text-right">Vues</TableHead>
            <TableHead className="text-right">Ajouts</TableHead>
            <TableHead className="text-right">Taux</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {a.produits.length === 0 && (
            <TableRow>
              <TableCell colSpan={4}>
                <EtatVide>
                  Aucune fiche produit consultée sur la période.
                </EtatVide>
              </TableCell>
            </TableRow>
          )}
          {a.produits.map((p) => {
            const taux = pourcent(p.ajouts, p.vues);
            // « À revoir » : assez de vues pour conclure, et moitié moins d'ajouts que la moyenne
            const aRevoir = p.vues >= 20 && taux < moyenne / 2;
            return (
              <TableRow key={p.produit_id}>
                <TableCell>
                  <Link
                    href={`/admin/produits/${p.produit_id}`}
                    className="font-semibold hover:text-orange-700"
                  >
                    {p.nom}
                  </Link>
                  <span className="block font-mono text-xs text-ink-muted">
                    {p.reference}
                  </span>
                  {aRevoir && (
                    <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-warning">
                      <ICONES.erreur aria-hidden className="size-3.5" />
                      Beaucoup vu, peu ajouté
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formater(p.vues, "entier")}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formater(p.ajouts, "entier")}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formater(taux, "pourcent")}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </section>
  );
}

function Recherches({ a }: { a: Audience }) {
  return (
    <section className="h-fit rounded-xl bg-white p-6">
      <h2 className="text-lg font-semibold">Ce que les clients cherchent</h2>
      {a.recherches.length === 0 ? (
        <p className="mt-3 text-ink-muted">Aucune recherche sur la période.</p>
      ) : (
        <ol className="mt-3 divide-y divide-border text-sm">
          {a.recherches.map((r) => (
            <li key={r.recherche} className="flex justify-between gap-3 py-2">
              <Link
                href={`/boutique?q=${encodeURIComponent(r.recherche)}`}
                target="_blank"
                className="hover:text-orange-700 hover:underline"
              >
                « {r.recherche} »
              </Link>
              <span className="text-ink-muted tabular-nums">
                <strong className="text-brun">
                  {formater(r.nombre, "entier")}
                </strong>{" "}
                fois · {formater(r.resultats, "entier")} résultat
                {r.resultats > 1 ? "s" : ""}
              </span>
            </li>
          ))}
        </ol>
      )}
      <h3 className="mt-6 flex items-center gap-2 font-semibold">
        <ICONES.rechercheVide aria-hidden className="size-4 text-danger" />
        Recherches sans résultat
      </h3>
      <p className="text-sm text-ink-muted">
        Des ventes possibles : produit à référencer, ou mot à ajouter à une
        description.
      </p>
      {a.recherches_sans_resultat.length === 0 ? (
        <p className="mt-3 text-sm text-ink-muted">
          Aucune : chaque recherche a trouvé au moins un produit.
        </p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2">
          {a.recherches_sans_resultat.map((r) => (
            <li
              key={r.recherche}
              className="rounded-full border border-danger/30 bg-danger/5 px-3 py-1 text-sm"
            >
              « {r.recherche} »{" "}
              <span className="font-semibold tabular-nums">× {r.nombre}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
