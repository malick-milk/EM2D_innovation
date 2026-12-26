import Link from "next/link";
import { Suspense } from "react";
import { MesureAudience } from "@/components/mesure-audience";
import { Logo } from "@/components/logo";
import type { LucideIcon } from "lucide-react";
import { MenuProduits } from "@/components/navigation/menu-produits";
import { TiroirProduits } from "@/components/navigation/tiroir-produits";
import { lireCategoriesSiPossible } from "@/lib/api";
import { lireMenu } from "@/lib/menu";
import { LIENS_RAPIDES } from "@/lib/navigation";
import { lirePanier } from "@/lib/panier";
import { ICONES } from "@/lib/icones";
import { cn } from "@/lib/utils";

/**
 * Gabarit de la boutique : en-tête (logo, recherche, compte, panier), barre de
 * navigation avec le menu « Tous nos produits » et les liens rapides (D-014, D-036),
 * pied de page. Les parenthèses de « (boutique) » créent un groupe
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
      <header className="relative bg-brun text-white">
        {/* Ligne 1 : logo, recherche, icônes avec leur nom dessous (D-036).
            Téléphone : menu + logo + compte + panier, recherche pleine largeur dessous */}
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:gap-x-6 sm:px-6 sm:py-4">
          <Suspense fallback={<TiroirProduits rayons={[]} />}>
            <MenuTelephone />
          </Suspense>
          {/* Le nom accessible du lien vient du logo (role="img") : « EM2D Innovation » */}
          <Link href="/" title="Accueil" className="flex min-h-11 items-center rounded-md text-[1.75rem] sm:text-[2.1rem]">
            <Logo variante="sombre" />
          </Link>
          {/* Formulaire GET : la recherche fonctionne même sans JavaScript.
              Plus de mot « Rechercher » : une loupe, dont le nom reste lu (aria-label) */}
          <form action="/boutique" role="search" className="relative order-last w-full sm:order-none sm:w-auto sm:flex-1">
            <label htmlFor="recherche" className="sr-only">
              Rechercher un produit
            </label>
            <input
              id="recherche"
              name="q"
              type="search"
              placeholder="Chercher un produit, une marque…"
              className="min-h-12 w-full rounded-full border-0 bg-white pr-14 pl-5 text-brun placeholder:text-ink-muted"
            />
            <button
              type="submit"
              aria-label="Rechercher"
              className="absolute top-1 right-1 flex size-10 items-center justify-center rounded-full bg-orange-700 text-white hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <ICONES.rechercher aria-hidden className="size-5" />
            </button>
          </form>
          <nav aria-label="Principal" className="ml-auto flex items-center gap-1 sm:gap-2">
            {/* Sur téléphone, « Contact » est dans le tiroir */}
            <LienIcone href="/contact" icone={ICONES.conseil} nom="Contact" className="hidden sm:flex" />
            <LienIcone href="/compte" icone={ICONES.utilisateur} nom="Compte" />
            {/* Le compteur lit un cookie : sous Suspense, le reste de l'en-tête reste statique */}
            <Suspense fallback={<LienPanier nombre={0} />}>
              <CompteurPanier />
            </Suspense>
          </nav>
        </div>
        {/* Ligne 2 (ordinateur) : « Tous nos produits » et les liens rapides, sur toute la largeur.
            Le temps que le catalogue arrive (ou si l'API ne répond pas), la barre garde sa forme */}
        <nav aria-label="Navigation rapide" className="hidden border-t border-white/10 lg:block">
          <ul className="mx-auto flex max-w-[1200px] items-stretch px-6 text-sm font-semibold">
            <li className="flex">
              <Suspense fallback={<MenuProduits rayons={[]} />}>
                <MenuOrdinateur />
              </Suspense>
            </li>
            {/* Les 5 liens se partagent le reste de la largeur, à intervalles ÉGAUX
                (justify-around : même espace autour de chaque lien, quelle que soit sa longueur) */}
            <li className="flex flex-1">
              <ul className="flex flex-1 justify-around pl-4">
                {LIENS_RAPIDES.map(({ nom, href, icone: Icone }) => (
                  <li key={nom} className="flex">
                    <Link
                      href={href}
                      className="flex min-h-13 items-center gap-2 rounded-md px-3 tracking-wide whitespace-nowrap uppercase hover:bg-brun-800 hover:text-orange-clair"
                    >
                      <Icone aria-hidden className="size-5 text-orange-clair" />
                      {nom}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          </ul>
        </nav>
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
                <Link href="/aide" className="hover:text-orange-clair">
                  Questions fréquentes
                </Link>
              </li>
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

async function MenuOrdinateur() {
  return <MenuProduits rayons={(await lireMenu()) ?? []} />;
}

async function MenuTelephone() {
  return <TiroirProduits rayons={(await lireMenu()) ?? []} />;
}

/** Icône avec son nom écrit dessous (Contact, Compte, Panier). */
function LienIcone({
  href,
  icone: Icone,
  nom,
  className,
  etiquette,
  pastille,
}: {
  href: string;
  icone: LucideIcon;
  nom: string;
  className?: string;
  /** Nom lu par les lecteurs d'écran, s'il dit plus que le nom affiché (« Panier, 2 articles ») */
  etiquette?: string;
  pastille?: number;
}) {
  return (
    <Link
      href={href}
      aria-label={etiquette}
      className={cn("flex min-h-11 min-w-14 flex-col items-center justify-center gap-1 rounded-md px-1 hover:text-orange-clair", className)}
    >
      <span className="relative">
        <Icone aria-hidden className="size-6" strokeWidth={1.75} />
        {pastille ? (
          <span aria-hidden className="absolute -top-2 -right-3 rounded-full bg-orange-700 px-1.5 text-[0.7rem] leading-5 font-bold tabular-nums">
            {pastille}
          </span>
        ) : null}
      </span>
      <span aria-hidden={etiquette ? true : undefined} className="text-xs font-semibold">
        {nom}
      </span>
    </Link>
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
    <LienIcone
      href="/panier"
      icone={ICONES.panierAchat}
      nom="Panier"
      etiquette={nombre > 0 ? `Panier, ${nombre} article${nombre > 1 ? "s" : ""}` : "Panier, vide"}
      pastille={nombre}
    />
  );
}
