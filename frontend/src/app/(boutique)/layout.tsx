import Link from "next/link";
import { classesBouton } from "@/components/ui/classes";
import { lireCategories } from "@/lib/api";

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
          <Link href="/" className="text-xl font-bold tracking-tight">
            EM2D <span className="text-ciel">Innovation</span>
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
          <nav aria-label="Principal" className="ml-auto flex items-center gap-5 font-semibold">
            <Link href="/boutique" className="hover:text-ciel">
              Boutique
            </Link>
            <Link href="/contact" className="hover:text-ciel">
              Contact
            </Link>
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
            <p className="font-bold text-white">EM2D Innovation</p>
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
            <p className="mt-2 text-sm">Paiement en ligne et à la livraison : bientôt disponible.</p>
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
