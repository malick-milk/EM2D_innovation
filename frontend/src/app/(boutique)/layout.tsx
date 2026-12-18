import Link from "next/link";
import { Suspense } from "react";
import { MesureAudience } from "@/components/mesure-audience";
import { Logo } from "@/components/logo";
import { classesBouton } from "@/components/ui/classes";
import { lireCategoriesSiPossible } from "@/lib/api";
import type { Categorie } from "@/lib/types";
import { lirePanier } from "@/lib/panier";
import { RAYONS } from "@/lib/rayons";
import { ICONES } from "@/lib/icones";

/**
 * Gabarit de la boutique : en-tête Navy et barre de catégories (structure inspirée
 * de LDLC, D-014), pied de page. Les parenthèses de « (boutique) » créent un groupe
 * de routes : il partage ce gabarit sans apparaître dans l'URL.
 */
export default function GabaritBoutique({ children }: LayoutProps<"/">) {
  return (
    <>
      <a href="#contenu" className="sr-only focus:not-sr-only focus:absolute focus:p-3">
        Aller au contenu
      </a>
      {/* Bandeau de réassurance, comme sur les grands sites marchands : ce que le
          client veut savoir avant d'acheter (livraison, paiement, conseil) */}
      <div className="bg-brun-800 text-xs text-white/85">
        <ul className="mx-auto flex max-w-[1200px] items-center justify-center gap-x-8 gap-y-1 overflow-x-auto px-6 py-2 whitespace-nowrap sm:justify-between">
          <li className="flex items-center gap-2">
            <ICONES.livraison aria-hidden className="size-4 text-orange-clair" />
            Livraison à Dakar et dans les régions
          </li>
          <li className="hidden items-center gap-2 sm:flex">
            <ICONES.paiement aria-hidden className="size-4 text-orange-clair" />
            Paiement à la livraison, Wave ou Orange Money
          </li>
          <li className="hidden items-center gap-2 md:flex">
            <ICONES.conseil aria-hidden className="size-4 text-orange-clair" />
            <Link href="/contact" className="hover:text-white hover:underline">
              Conseil avant achat
            </Link>
          </li>
        </ul>
      </div>
      <header className="bg-brun text-white">
        {/* Téléphone : logo + compte + panier sur une ligne, recherche pleine largeur dessous */}
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-6 sm:py-4">
          {/* Le nom accessible du lien vient du logo (role="img") : « EM2D Innovation » */}
          <Link href="/" title="Accueil" className="flex min-h-11 items-center rounded-md text-[1.75rem] sm:text-[2rem]">
            <Logo variante="sombre" />
          </Link>
          {/* Formulaire GET : la recherche fonctionne même sans JavaScript */}
          <form action="/boutique" role="search" className="order-last flex w-full gap-2 sm:order-none sm:w-auto sm:flex-1">
            <label htmlFor="recherche" className="sr-only">
              Rechercher un produit
            </label>
            <input
              id="recherche"
              name="q"
              type="search"
              placeholder="Routeur, SSD, onduleur…"
              className="min-h-11 w-full rounded-full border-0 bg-white px-5 text-brun placeholder:text-ink-muted"
            />
            <button type="submit" className={classesBouton("primaire")}>
              Rechercher
            </button>
          </form>
          <nav aria-label="Principal" className="ml-auto flex items-center gap-4 font-semibold sm:gap-5">
            {/* Sur téléphone, « Tous les produits » et « Contact » sont dans la barre des rayons */}
            <Link href="/boutique" className="hidden hover:text-orange sm:inline">
              Boutique
            </Link>
            <Link href="/contact" className="hidden hover:text-orange sm:inline">
              Contact
            </Link>
            {/* Sur mobile, icône seule : le nom reste lu par les lecteurs d'écran (aria-label) */}
            <Link href="/compte" aria-label="Mon compte" className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 hover:text-orange">
              <ICONES.utilisateur aria-hidden className="size-5" />
              <span aria-hidden className="hidden sm:inline">
                Compte
              </span>
            </Link>
            {/* Le compteur lit un cookie : sous Suspense, le reste de l'en-tête reste statique */}
            <Suspense fallback={<LienPanier nombre={0} />}>
              <CompteurPanier />
            </Suspense>
          </nav>
        </div>
        {/* Le temps que le catalogue arrive (ou si l'API ne répond pas), la barre garde sa hauteur */}
        <Suspense fallback={<BarreRayons rayons={[]} />}>
          <BarreCategories />
        </Suspense>
      </header>

      {/* useSearchParams lit l'adresse de la requête : sous Suspense (cacheComponents) */}
      <Suspense fallback={null}>
        <MesureAudience />
      </Suspense>
      <main id="contenu" className="flex flex-1 flex-col">
        {children}
      </main>

      <footer className="bg-brun text-white/80">
        <div className="mx-auto grid max-w-[1200px] gap-10 px-6 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo variante="sombre" className="text-2xl" />
            <p className="mt-3 text-sm leading-relaxed">
              Matériel informatique, réseaux, bureautique et agriculture intelligente. Conseil et vente à Dakar, Sénégal.
            </p>
          </div>
          <Suspense fallback={<div />}>
            <PiedRayons />
          </Suspense>
          <div>
            <p className="font-semibold text-white">Aide</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/contact" className="hover:text-orange-clair">
                  Nous contacter
                </Link>
              </li>
              <li>
                <Link href="/contact?sujet=entreprise" className="hover:text-orange-clair">
                  Devis entreprise
                </Link>
              </li>
              <li>
                <Link href="/compte" className="hover:text-orange-clair">
                  Mes commandes
                </Link>
              </li>
              <li>
                <Link href="/panier" className="hover:text-orange-clair">
                  Mon panier
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-white">Paiement et livraison</p>
            <p className="mt-3 text-sm leading-relaxed">Après votre commande, nous vous appelons pour la confirmer et convenir de la livraison.</p>
            <ul aria-label="Moyens de paiement acceptés" className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
              {["Espèces", "Wave", "Orange Money", "Virement"].map((moyen) => (
                <li key={moyen} className="rounded-md border border-white/20 px-2 py-1 text-white">
                  {moyen}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <p className="mx-auto max-w-[1200px] px-6 py-4 text-xs text-white/60">© EM2D Innovation · Dakar, Sénégal</p>
        </div>
      </footer>
    </>
  );
}

async function BarreCategories() {
  const categories = (await lireCategoriesSiPossible()) ?? [];
  return <BarreRayons rayons={categories.filter((c) => c.parent_id === null)} />;
}

function BarreRayons({ rayons }: { rayons: Categorie[] }) {
  return (
    <nav aria-label="Catégories" className="border-t border-white/10 bg-brun">
      <ul className="mx-auto flex max-w-[1200px] gap-1 overflow-x-auto px-4 text-sm font-semibold">
        <li>
          <Link href="/boutique" className="flex min-h-12 items-center px-3 whitespace-nowrap hover:bg-brun-800 hover:text-orange-clair">
            Tous les produits
          </Link>
        </li>
        {rayons.map((c) => {
          const Icone = RAYONS[c.slug]?.icone;
          return (
            <li key={c.id}>
              <Link
                href={`/boutique?categorie=${c.slug}`}
                className="flex min-h-12 items-center gap-2 px-3 whitespace-nowrap hover:bg-brun-800 hover:text-orange-clair"
              >
                {Icone && <Icone aria-hidden className="size-4 text-orange-clair" />}
                {c.nom}
              </Link>
            </li>
          );
        })}
        <li className="sm:hidden">
          <Link href="/contact" className="flex min-h-12 items-center gap-2 px-3 whitespace-nowrap hover:bg-brun-800 hover:text-orange-clair">
            <ICONES.conseil aria-hidden className="size-4 text-orange-clair" />
            Contact
          </Link>
        </li>
      </ul>
    </nav>
  );
}

async function PiedRayons() {
  const rayons = ((await lireCategoriesSiPossible()) ?? []).filter((c) => c.parent_id === null);
  if (rayons.length === 0) return <div />;
  return (
    <div>
      <p className="font-semibold text-white">Nos rayons</p>
      <ul className="mt-3 space-y-2 text-sm">
        {rayons.map((r) => (
          <li key={r.id}>
            <Link href={`/boutique?categorie=${r.slug}`} className="hover:text-orange-clair">
              {r.nom}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

async function CompteurPanier() {
  const lignes = await lirePanier();
  return <LienPanier nombre={lignes.reduce((total, l) => total + l.quantite, 0)} />;
}

function LienPanier({ nombre }: { nombre: number }) {
  return (
    <Link
      href="/panier"
      className="relative flex min-h-11 min-w-11 items-center justify-center gap-1.5 hover:text-orange"
      aria-label={nombre > 0 ? `Panier, ${nombre} article${nombre > 1 ? "s" : ""}` : "Panier, vide"}
    >
      <ICONES.panierAchat aria-hidden className="size-5" />
      <span aria-hidden className="hidden sm:inline">
        Panier
      </span>
      {nombre > 0 && (
        <span aria-hidden className="rounded-full bg-orange-700 px-2 py-0.5 text-xs font-bold tabular-nums">
          {nombre}
        </span>
      )}
    </Link>
  );
}
