"use client";

import Link from "next/link";
import { useRef } from "react";
import { ICONES } from "@/lib/icones";
import { LIENS_RAPIDES, urlCategorie, type RayonMenu } from "@/lib/navigation";
import { RAYONS, visuelCategorie } from "@/lib/rayons";
import { cn } from "@/lib/utils";

/**
 * « Tous nos produits » sur téléphone et tablette (D-036) : un tiroir qui glisse
 * depuis la gauche.
 *
 * C'est un <dialog> natif ouvert avec showModal(). Le navigateur fait alors tout
 * le travail d'accessibilité qu'on devrait sinon écrire à la main :
 * - le focus entre dans le tiroir et ne peut plus en sortir avec Tab ;
 * - Échap le ferme ;
 * - le reste de la page devient inerte (ni clic, ni lecteur d'écran) ;
 * - à la fermeture, le focus revient sur le bouton qui l'a ouvert.
 *
 * Les rayons sont des <details name="rayons"> : un accordéon sans JavaScript, où
 * ouvrir un rayon referme les autres (attribut name, comme des boutons radio).
 */
export function TiroirProduits({ rayons }: { rayons: RayonMenu[] }) {
  const tiroir = useRef<HTMLDialogElement>(null);
  const fermer = () => tiroir.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={() => tiroir.current?.showModal()}
        aria-label="Tous nos produits"
        aria-haspopup="dialog"
        className="flex size-11 items-center justify-center rounded-md hover:text-orange-clair lg:hidden"
      >
        <ICONES.menu aria-hidden className="size-6" />
      </button>

      <dialog
        ref={tiroir}
        aria-label="Tous nos produits"
        // Un clic sur le fond (le dialog lui-même, hors du contenu) ou sur un lien ferme
        onClick={(e) => {
          if (e.target === e.currentTarget || (e.target as HTMLElement).closest("a")) fermer();
        }}
        className="m-0 h-dvh max-h-none w-[88%] max-w-sm bg-white p-0 text-brun shadow-2xl backdrop:bg-brun/60 lg:hidden"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between bg-brun px-4 py-2 text-white">
            <p className="font-bold">Tous nos produits</p>
            <button type="button" onClick={fermer} aria-label="Fermer le menu" className="flex size-11 items-center justify-center rounded-md">
              <ICONES.fermer aria-hidden className="size-6" />
            </button>
          </div>

          <nav aria-label="Rayons et liens rapides" className="flex-1 overflow-y-auto">
            <ul>
              {rayons.map((r, i) => {
                const visuel = RAYONS[r.slug] ?? visuelCategorie(r.slug);
                const Icone = visuel.icone;
                return (
                  <li key={r.slug} className="border-b border-border">
                    <details name="rayons" open={i === 0} className="group">
                      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 font-semibold group-open:text-orange-700 [&::-webkit-details-marker]:hidden">
                        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", visuel.fond)}>
                          <Icone aria-hidden className={cn("size-5", visuel.accent)} />
                        </span>
                        <span className="flex-1">{r.nom}</span>
                        <ICONES.deplier aria-hidden className="size-5 text-ink-muted transition-transform group-open:rotate-180" />
                      </summary>
                      <ul className="bg-creme pb-2">
                        {r.sousCategories.map((s) => {
                          const IconeSous = visuelCategorie(s.slug).icone;
                          return (
                            <li key={s.slug}>
                              <Link href={urlCategorie(s.slug)} className="flex min-h-11 items-center gap-3 pr-4 pl-16 text-sm font-semibold">
                                <IconeSous aria-hidden className="size-4 text-orange-700" />
                                {s.nom}
                              </Link>
                            </li>
                          );
                        })}
                        <li>
                          <Link href={urlCategorie(r.slug)} className="flex min-h-11 items-center gap-1 pl-16 text-sm font-semibold text-orange-700">
                            Tout le rayon {r.nom}
                            <ICONES.voirPlus aria-hidden className="size-4" />
                          </Link>
                        </li>
                      </ul>
                    </details>
                  </li>
                );
              })}
              <li className="border-b border-border">
                <Link href="/boutique" className="flex min-h-12 items-center gap-3 px-4 text-sm font-semibold">
                  <ICONES.catalogue aria-hidden className="size-5 text-orange-700" />
                  Tous les produits
                </Link>
              </li>
              {LIENS_RAPIDES.map(({ nom, href, icone: Icone }) => (
                <li key={nom} className="border-b border-border">
                  <Link href={href} className="flex min-h-12 items-center gap-3 px-4 text-sm font-semibold">
                    <Icone aria-hidden className="size-5 text-orange-700" />
                    {nom}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/contact" className="flex min-h-12 items-center gap-3 px-4 text-sm font-semibold">
                  <ICONES.conseil aria-hidden className="size-5 text-orange-700" />
                  Contact
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </dialog>
    </>
  );
}
