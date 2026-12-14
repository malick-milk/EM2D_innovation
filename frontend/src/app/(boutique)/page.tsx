import Link from "next/link";
import { CarteProduit } from "@/components/carte-produit";
import { classesBouton } from "@/components/ui/classes";
import { lireCategories, rechercherProduits } from "@/lib/api";

// Fond pastel par catégorie de départ (DESIGN_SYSTEM.md §2.1) ; texte toujours Navy.
const FONDS: Record<string, string> = {
  informatique: "bg-ciel-100",
  reseaux: "bg-lavande",
  bureautique: "bg-cream",
  agriculture: "bg-terracotta-100",
};

const DESCRIPTIONS: Record<string, string> = {
  informatique: "Ordinateurs, stockage, accessoires.",
  reseaux: "Routeurs, switchs, Wi-Fi.",
  bureautique: "Imprimantes, onduleurs.",
  agriculture: "Irrigation, capteurs connectés.",
};

export default function Accueil() {
  return (
    <>
      <section className="bg-navy text-white">
        <div className="mx-auto max-w-[1200px] px-6 pt-12 pb-20">
          <p className="inline-flex rounded-full bg-sand px-3 py-1 text-sm font-semibold tracking-wide text-navy uppercase">
            Boutique en ligne · Sénégal
          </p>
          <h1 className="mt-4 max-w-2xl text-3xl font-bold sm:text-4xl">
            Le matériel informatique et réseau, au juste prix.
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-white/80">
            Ordinateurs, réseaux, bureautique et équipements pour l&apos;agriculture intelligente,
            choisis et conseillés par EM2D Innovation.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/boutique" className={classesBouton("primaire")}>
              Tous nos produits
            </Link>
            <Link href="/contact" className="inline-flex min-h-11 items-center rounded-full bg-white px-6 font-semibold text-navy hover:bg-ciel-100">
              Demander un conseil
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1200px] px-6 py-16">
        <h2 className="text-2xl font-semibold">Nos rayons</h2>
        <Rayons />
      </section>

      <section className="mx-auto w-full max-w-[1200px] px-6 pb-16">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl font-semibold">Nouveautés</h2>
          <Link href="/boutique" className={classesBouton("discret")}>
            Voir tout le catalogue
          </Link>
        </div>
        <Nouveautes />
      </section>
    </>
  );
}

async function Rayons() {
  const rayons = (await lireCategories()).filter((c) => c.parent_id === null);
  return (
    <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {rayons.map((r) => (
        <Link
          key={r.id}
          href={`/boutique?categorie=${r.slug}`}
          className={`rounded-xl p-6 transition-shadow hover:shadow-[0_4px_16px_rgba(11,31,58,0.08)] ${FONDS[r.slug] ?? "bg-white"}`}
        >
          <h3 className="text-lg font-semibold">{r.nom}</h3>
          <p className="mt-2 text-navy/80">{DESCRIPTIONS[r.slug] ?? "Voir les produits"}</p>
        </Link>
      ))}
    </div>
  );
}

async function Nouveautes() {
  const { elements } = await rechercherProduits({ taille: 8 });
  if (elements.length === 0) {
    return <p className="mt-6 text-ink-muted">Le catalogue arrive bientôt.</p>;
  }
  return (
    <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {elements.map((p) => (
        <CarteProduit key={p.id} produit={p} />
      ))}
    </div>
  );
}
