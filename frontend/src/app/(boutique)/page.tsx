import Link from "next/link";
import { Suspense } from "react";
import { CarteProduit } from "@/components/carte-produit";
import { classesBouton } from "@/components/ui/classes";
import { lireCategoriesSiPossible, rechercherProduitsSiPossible } from "@/lib/api";
import { RAYONS, visuelCategorie } from "@/lib/rayons";
import { ICONES } from "@/lib/icones";

/*
 * Page d'accueil, structure inspirée des grands sites marchands (D-023) :
 *   1. une grande bannière + deux tuiles promotionnelles (ce qu'on voit sans défiler) ;
 *   2. une barre de réassurance (les questions que se pose un acheteur) ;
 *   3. les rayons, avec leurs sous-catégories cliquables ;
 *   4. les nouveautés ;
 *   5. un bandeau pour les clients professionnels.
 * Aucune promesse invérifiable (« livré en 24 h ») : seulement ce que l'entreprise fait.
 */

const REASSURANCE = [
  { icone: ICONES.livraison, titre: "Livraison", texte: "À Dakar et dans les régions, selon la zone" },
  { icone: ICONES.paiement, titre: "Paiement souple", texte: "À la livraison, Wave ou Orange Money" },
  { icone: ICONES.conseil, titre: "Conseil", texte: "Un technicien vous aide à choisir" },
  { icone: ICONES.suivi, titre: "Suivi", texte: "L'état de votre commande dans votre compte" },
];

export default function Accueil() {
  return (
    <>
      <section className="bg-creme">
        <div className="mx-auto grid max-w-[1200px] gap-4 px-4 py-6 sm:px-6 lg:grid-cols-3">
          <BannierePrincipale />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <TuilePromo
              href="/boutique?categorie=reseaux"
              fond="bg-orange-100"
              accent="text-orange-700"
              surtitre="Réseaux"
              titre="Équipez votre bureau en Wi-Fi"
              rayon="reseaux"
            />
            <TuilePromo
              href="/boutique?categorie=agriculture"
              fond="bg-vert-100"
              accent="text-success"
              surtitre="Agriculture intelligente"
              titre="Irrigation et capteurs connectés"
              rayon="agriculture"
            />
          </div>
        </div>
      </section>

      <section aria-label="Nos engagements" className="border-y border-border bg-white">
        <ul className="mx-auto grid max-w-[1200px] grid-cols-2 gap-4 px-4 py-5 sm:px-6 lg:grid-cols-4">
          {REASSURANCE.map(({ icone: Icone, titre, texte }) => (
            <li key={titre} className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-orange-100 text-orange-700">
                <Icone aria-hidden className="size-5" />
              </span>
              <span>
                <span className="block text-sm font-semibold">{titre}</span>
                <span className="block text-sm text-ink-muted">{texte}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto w-full max-w-[1200px] px-4 pt-12 sm:px-6">
        <h2 className="text-2xl font-semibold">Nos rayons</h2>
        <Suspense fallback={<Squelette hauteur="h-40" />}>
          <Rayons />
        </Suspense>
      </section>

      <section className="mx-auto w-full max-w-[1200px] px-4 py-12 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl font-semibold">Nouveautés</h2>
          <Link href="/boutique" className={classesBouton("discret", true)}>
            Voir tout
            <ICONES.voirPlus aria-hidden className="size-4" />
          </Link>
        </div>
        <Suspense fallback={<Squelette hauteur="h-72" grille="grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" />}>
          <Nouveautes />
        </Suspense>
      </section>

      <section className="mx-auto w-full max-w-[1200px] px-4 pb-16 sm:px-6">
        <div className="flex flex-col items-start gap-6 rounded-2xl bg-brun p-8 text-white sm:flex-row sm:items-center">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-brun-800 text-orange-clair">
            <ICONES.entreprise aria-hidden className="size-7" />
          </span>
          <div className="flex-1">
            <h2 className="text-xl font-semibold">Entreprises, écoles, exploitations agricoles</h2>
            <p className="mt-1 text-white/80">
              Vous équipez plusieurs postes ou un réseau complet ? Décrivez votre besoin, nous vous envoyons un devis.
            </p>
          </div>
          <Link href="/contact?sujet=entreprise" className={classesBouton("primaire")}>
            Demander un devis
          </Link>
        </div>
      </section>
    </>
  );
}

function BannierePrincipale() {
  const Icone = RAYONS.informatique.icone;
  return (
    <div className="relative overflow-hidden rounded-2xl bg-brun p-8 text-white sm:p-10 lg:col-span-2">
      {/* Décor : cercles et grande icône en filigrane, masqués aux lecteurs d'écran */}
      <div aria-hidden className="absolute -top-16 -right-16 size-72 rounded-full bg-brun-800" />
      <div aria-hidden className="absolute -right-6 bottom-[-4rem] size-56 rounded-full border-[24px] border-orange-700/40" />
      <Icone aria-hidden strokeWidth={1} className="absolute right-8 bottom-8 hidden size-44 text-orange-clair/80 sm:block" />
      <div className="relative max-w-md">
        <p className="inline-flex rounded-full bg-sable px-3 py-1 text-xs font-semibold tracking-wide text-brun uppercase">
          Boutique en ligne · Sénégal
        </p>
        <h1 className="mt-4 text-3xl leading-tight font-bold sm:text-4xl">
          Le matériel informatique et réseau, au juste prix.
        </h1>
        <p className="mt-4 text-white/80">
          Ordinateurs, réseaux, bureautique et agriculture intelligente, choisis et conseillés par EM2D Innovation.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/boutique" className={classesBouton("primaire")}>
            Voir les produits
          </Link>
          <Link
            href="/contact"
            className="inline-flex min-h-11 items-center rounded-full bg-white px-6 font-semibold text-brun hover:bg-orange-100"
          >
            Demander un conseil
          </Link>
        </div>
      </div>
    </div>
  );
}

function TuilePromo({
  href,
  fond,
  accent,
  surtitre,
  titre,
  rayon,
}: {
  href: string;
  fond: string;
  accent: string;
  surtitre: string;
  titre: string;
  rayon: string;
}) {
  const Icone = visuelCategorie(rayon).icone;
  return (
    <Link
      href={href}
      className={`group relative flex min-h-40 flex-col justify-between overflow-hidden rounded-2xl p-6 transition-shadow hover:shadow-[0_4px_16px_rgba(43,30,23,0.12)] ${fond}`}
    >
      <Icone aria-hidden strokeWidth={1.25} className={`absolute -right-3 -bottom-3 size-28 opacity-30 ${accent}`} />
      <span className="relative">
        <span className={`block text-xs font-semibold tracking-wide uppercase ${accent}`}>{surtitre}</span>
        <span className="mt-1 block max-w-[14rem] text-lg leading-snug font-semibold">{titre}</span>
      </span>
      <span className={`relative mt-4 inline-flex items-center gap-1 text-sm font-semibold ${accent}`}>
        Découvrir
        <ICONES.voirPlus aria-hidden className="size-4 transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  );
}

/** Emplacement des cartes pendant le chargement : la page ne « saute » pas quand elles arrivent. */
function Squelette({ hauteur, grille = "gap-4 sm:grid-cols-2 lg:grid-cols-4" }: { hauteur: string; grille?: string }) {
  return (
    <div aria-hidden className={`mt-6 grid ${grille}`}>
      {[1, 2, 3, 4].map((n) => (
        <div key={n} className={`${hauteur} rounded-2xl border border-border bg-white motion-safe:animate-pulse`} />
      ))}
    </div>
  );
}

function CatalogueIndisponible() {
  return (
    <p className="mt-6 flex items-center gap-2 rounded-2xl border border-border bg-white p-5 text-ink-muted">
      <ICONES.attente aria-hidden className="size-5 shrink-0 text-orange-700" />
      Le catalogue est momentanément indisponible. Réessayez dans un instant.
    </p>
  );
}

async function Rayons() {
  const categories = await lireCategoriesSiPossible();
  if (categories === null) return <CatalogueIndisponible />;
  const rayons = categories.filter((c) => c.parent_id === null);
  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {rayons.map((r) => {
        const { icone: Icone, fond, accent, accroche } = visuelCategorie(r.slug);
        const sous = categories.filter((c) => c.parent_id === r.id);
        return (
          <div key={r.id} className="flex flex-col rounded-2xl border border-border bg-white p-5">
            <Link href={`/boutique?categorie=${r.slug}`} className="group flex items-center gap-3">
              <span className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${fond} ${accent}`}>
                <Icone aria-hidden className="size-6" />
              </span>
              <span>
                <span className="block font-semibold group-hover:text-orange-700 group-hover:underline">{r.nom}</span>
                <span className="block text-sm text-ink-muted">{accroche}</span>
              </span>
            </Link>
            {sous.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
                {sous.map((s) => (
                  <li key={s.id}>
                    <Link
                      href={`/boutique?categorie=${s.slug}`}
                      className="inline-flex min-h-9 items-center rounded-full bg-creme px-3 text-sm hover:bg-orange-100 hover:text-orange-700"
                    >
                      {s.nom}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

async function Nouveautes() {
  const page = await rechercherProduitsSiPossible({ taille: 8 });
  if (page === null) return <CatalogueIndisponible />;
  const { elements } = page;
  if (elements.length === 0) {
    return <p className="mt-6 text-ink-muted">Le catalogue arrive bientôt.</p>;
  }
  return (
    <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {elements.map((p) => (
        <CarteProduit key={p.id} produit={p} />
      ))}
    </div>
  );
}
