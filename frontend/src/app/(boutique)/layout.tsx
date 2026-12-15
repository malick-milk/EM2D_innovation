import { ShoppingCart, UserRound } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { classesBouton } from "@/components/ui/classes";
import { lireCategories } from "@/lib/api";
import { lirePanier } from "@/lib/panier";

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
      <header className="bg-navy text-white">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-4 px-6 py-4">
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
              className="min-h-11 w-full rounded-full border-0 bg-white px-5 text-navy placeholder:text-ink-muted"
            />
            <button type="submit" className={classesBouton("primaire")}>
              Rechercher
            </button>
          </form>
          <nav aria-label="Principal" className="ml-auto flex items-center gap-4 font-semibold sm:gap-5">
            <Link href="/boutique" className="hover:text-ciel">
              Boutique
            </Link>
            <Link href="/contact" className="hover:text-ciel">
              Contact
            </Link>
            {/* Sur mobile, icône seule : le nom reste lu par les lecteurs d'écran (aria-label) */}
            <Link href="/compte" aria-label="Mon compte" className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 hover:text-ciel">
              <UserRound aria-hidden className="size-5" />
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
        <BarreCategories />
      </header>

      <main id="contenu" className="flex flex-1 flex-col">
        {children}
      </main>

      <footer className="bg-navy text-white/80">
        <div className="mx-auto grid max-w-[1200px] gap-8 px-6 py-12 sm:grid-cols-3">
          <div>
            <Logo variante="sombre" className="text-2xl" />
            <p className="mt-2 text-sm">Matériel informatique, réseaux, bureautique et agriculture intelligente. Dakar, Sénégal.</p>
          </div>
          <div>
            <p className="font-semibold text-white">Boutique</p>
            <ul className="mt-2 space-y-1 text-sm">
              <li>
                <Link href="/boutique" className="hover:text-ciel">
                  Tous les produits
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-ciel">
                  Nous contacter
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-white">Paiement</p>
            <p className="mt-2 text-sm">Après votre commande, nous vous appelons pour la confirmer et convenir du paiement. Paiement en ligne : bientôt disponible.</p>
          </div>
        </div>
      </footer>
    </>
  );
}

async function BarreCategories() {
  const categories = (await lireCategories()).filter((c) => c.parent_id === null);
  return (
    <nav aria-label="Catégories" className="bg-navy-800">
      <ul className="mx-auto flex max-w-[1200px] gap-6 overflow-x-auto px-6 py-3 text-sm font-semibold">
        {categories.map((c) => (
          <li key={c.id}>
            <Link href={`/boutique?categorie=${c.slug}`} className="whitespace-nowrap hover:text-ciel">
              {c.nom}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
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
      className="relative flex min-h-11 min-w-11 items-center justify-center gap-1.5 hover:text-ciel"
      aria-label={nombre > 0 ? `Panier, ${nombre} article${nombre > 1 ? "s" : ""}` : "Panier, vide"}
    >
      <ShoppingCart aria-hidden className="size-5" />
      <span aria-hidden className="hidden sm:inline">
        Panier
      </span>
      {nombre > 0 && (
        <span aria-hidden className="rounded-full bg-terracotta px-2 py-0.5 text-xs font-bold tabular-nums">
          {nombre}
        </span>
      )}
    </Link>
  );
}
