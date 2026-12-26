"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { classesBouton } from "@/components/ui/classes";
import { ICONES } from "@/lib/icones";
import { urlCategorie, type RayonMenu } from "@/lib/navigation";
import { RAYONS, visuelCategorie } from "@/lib/rayons";
import { cn } from "@/lib/utils";

/**
 * « Tous nos produits » sur ordinateur (D-036) : un bouton qui ouvre un grand menu
 * sous la barre de navigation. À gauche les rayons, au centre les sous-catégories du
 * rayon survolé (ou ayant le focus clavier), à droite un encart du rayon.
 *
 * Accessibilité (motif « disclosure » de l'ARIA Authoring Practices) :
 * - bouton avec aria-expanded et aria-controls : le lecteur d'écran annonce
 *   « Tous nos produits, réduit / développé » ;
 * - Échap ferme le menu et rend le focus au bouton ;
 * - un clic en dehors ferme le menu, un clic sur un lien aussi ;
 * - les rayons sont des liens ordinaires : Tab les parcourt, et le focus change le
 *   rayon affiché comme le survol de la souris.
 */
export function MenuProduits({ rayons }: { rayons: RayonMenu[] }) {
  const [ouvert, setOuvert] = useState(false);
  const [actif, setActif] = useState(rayons[0]?.slug ?? "");
  const conteneur = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const idPanneau = useId();

  useEffect(() => {
    if (!ouvert) return;
    function touche(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOuvert(false);
        bouton.current?.focus();
      }
    }
    function clicDehors(e: PointerEvent) {
      if (!conteneur.current?.contains(e.target as Node)) setOuvert(false);
    }
    document.addEventListener("keydown", touche);
    document.addEventListener("pointerdown", clicDehors);
    // Le « finally » d'un effet React : on retire les écouteurs à la fermeture
    return () => {
      document.removeEventListener("keydown", touche);
      document.removeEventListener("pointerdown", clicDehors);
    };
  }, [ouvert]);

  const rayon = rayons.find((r) => r.slug === actif) ?? rayons[0];

  // API indisponible : un simple lien vers la boutique, qui marche toujours
  if (!rayon) {
    return (
      <Link href="/boutique" className={cn(STYLE_ONGLET, "bg-orange-700 text-white hover:bg-orange-800")}>
        <ICONES.menu aria-hidden className="size-5" />
        Tous nos produits
      </Link>
    );
  }

  return (
    // display: contents : le conteneur ne crée pas de boîte, le panneau se place donc
    // par rapport à l'en-tête entier (position: relative), sur toute la largeur
    <div ref={conteneur} className="contents">
      <button
        ref={bouton}
        type="button"
        aria-expanded={ouvert}
        aria-controls={idPanneau}
        onClick={() => setOuvert(!ouvert)}
        className={cn(STYLE_ONGLET, ouvert ? "bg-creme text-brun" : "bg-orange-700 text-white hover:bg-orange-800")}
      >
        <ICONES.menu aria-hidden className="size-5" />
        Tous nos produits
        <ICONES.deplier aria-hidden className={cn("size-4 transition-transform", ouvert && "rotate-180")} />
      </button>

      <div
        id={idPanneau}
        hidden={!ouvert}
        // Un clic sur n'importe quel lien du panneau le referme (la page change)
        onClick={(e) => (e.target as HTMLElement).closest("a") && setOuvert(false)}
        className="absolute inset-x-0 top-full z-30"
      >
        <div className="mx-auto max-w-[1200px] px-6">
          <div className="flex overflow-hidden rounded-b-2xl bg-white text-brun shadow-2xl ring-1 ring-black/5">
            <ColonneRayons rayons={rayons} actif={rayon.slug} choisir={setActif} />
            <SousCategories rayon={rayon} />
            <EncartRayon rayon={rayon} />
          </div>
        </div>
      </div>
    </div>
  );
}

// Même largeur (w-64) que la colonne des rayons : l'onglet ouvert « coule » dans le panneau
const STYLE_ONGLET =
  "flex min-h-13 w-64 items-center justify-center gap-2 rounded-t-xl px-4 font-semibold tracking-wide whitespace-nowrap uppercase focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white";

function ColonneRayons({ rayons, actif, choisir }: { rayons: RayonMenu[]; actif: string; choisir: (slug: string) => void }) {
  return (
    <div className="w-64 shrink-0 border-r border-border bg-creme py-2">
      <ul>
        {rayons.map((r) => {
          const visuel = RAYONS[r.slug] ?? visuelCategorie(r.slug);
          const Icone = visuel.icone;
          const estActif = r.slug === actif;
          return (
            <li key={r.slug}>
              <Link
                href={urlCategorie(r.slug)}
                onMouseEnter={() => choisir(r.slug)}
                onFocus={() => choisir(r.slug)}
                aria-current={estActif ? "true" : undefined}
                className={cn(
                  "flex min-h-14 items-center gap-3 border-l-4 px-4 font-semibold",
                  estActif ? "border-orange-700 bg-white text-orange-700" : "border-transparent hover:bg-white",
                )}
              >
                <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", visuel.fond)}>
                  <Icone aria-hidden className={cn("size-5", visuel.accent)} />
                </span>
                <span className="flex-1">{r.nom}</span>
                <ICONES.suivant aria-hidden className="size-4 text-ink-muted" />
              </Link>
            </li>
          );
        })}
      </ul>
      <ul className="mx-4 mt-2 border-t border-border pt-2 text-sm font-semibold">
        <li>
          <Link href="/boutique" className="flex min-h-11 items-center gap-3 hover:text-orange-700">
            <ICONES.catalogue aria-hidden className="size-4 text-orange-700" />
            Tous les produits
          </Link>
        </li>
        <li>
          <Link href="/contact?sujet=entreprise" className="flex min-h-11 items-center gap-3 hover:text-orange-700">
            <ICONES.entreprise aria-hidden className="size-4 text-orange-700" />
            Devis entreprise
          </Link>
        </li>
      </ul>
    </div>
  );
}

function SousCategories({ rayon }: { rayon: RayonMenu }) {
  // Un rayon sans sous-catégorie montre directement ses produits
  const groupes = rayon.sousCategories.length > 0 ? rayon.sousCategories : [{ slug: rayon.slug, nom: rayon.nom, produits: rayon.produits }];
  return (
    <div className="flex-1 p-6">
      <div className="flex items-baseline justify-between gap-4 border-b border-border pb-3">
        <p className="text-xl font-bold">{rayon.nom}</p>
        <Link href={urlCategorie(rayon.slug)} className="flex items-center gap-1 text-sm font-semibold text-orange-700 hover:underline">
          Tout le rayon {rayon.nom}
          <ICONES.voirPlus aria-hidden className="size-4" />
        </Link>
      </div>
      <ul className="mt-5 grid grid-cols-3 gap-x-8 gap-y-6">
        {groupes.map((s) => {
          const Icone = visuelCategorie(s.slug).icone;
          return (
            <li key={s.slug}>
              <Link href={urlCategorie(s.slug)} className="flex items-start gap-2 leading-snug font-bold hover:text-orange-700">
                <Icone aria-hidden className="mt-0.5 size-4 shrink-0 text-orange-700" />
                {s.nom}
              </Link>
              <ul className="mt-2 space-y-1.5 text-sm">
                {s.produits.map((p) => (
                  <li key={p.slug}>
                    <Link href={`/produits/${p.slug}`} className="text-ink-muted hover:text-brun hover:underline">
                      {p.nom}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href={urlCategorie(s.slug)} className="font-semibold text-orange-700 hover:underline">
                    Voir +<span className="sr-only"> : {s.nom}</span>
                  </Link>
                </li>
              </ul>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function EncartRayon({ rayon }: { rayon: RayonMenu }) {
  const visuel = RAYONS[rayon.slug] ?? visuelCategorie(rayon.slug);
  const Icone = visuel.icone;
  return (
    <div className={cn("flex w-60 shrink-0 flex-col justify-between p-6", visuel.fond)}>
      <div>
        <Icone aria-hidden className={cn("size-12", visuel.accent)} strokeWidth={1.5} />
        <p className="mt-4 text-lg font-bold">{rayon.nom}</p>
        <p className="mt-1 text-sm text-ink-muted">{visuel.accroche}</p>
      </div>
      <div className="mt-6 space-y-3">
        <Link href={urlCategorie(rayon.slug)} className={cn(classesBouton("primaire"), "w-full")}>
          Découvrir<span className="sr-only"> le rayon {rayon.nom}</span>
        </Link>
        <p className="flex items-center gap-2 text-xs text-ink-muted">
          <ICONES.conseil aria-hidden className="size-4 shrink-0 text-orange-700" />
          <Link href="/contact" className="hover:text-brun hover:underline">
            Un doute ? Conseil gratuit avant achat
          </Link>
        </p>
      </div>
    </div>
  );
}
