"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { ICONES_RUBRIQUES, type Rubrique } from "@/lib/icones";
import { cn } from "@/lib/utils";

/**
 * Lien du menu latéral : icône de la rubrique + libellé, et rubrique active mise
 * en évidence (fond, barre orange, aria-current). usePathname lit l'adresse côté
 * navigateur : c'est pour cela que ce petit composant est un composant client.
 */
export function LienMenu({ href, libelle }: { href: Rubrique; libelle: string }) {
  const chemin = usePathname();
  // « /admin » n'est actif que sur le tableau de bord, pas sur toutes les sous-pages
  const actif = href === "/admin" ? chemin === "/admin" : chemin === href || chemin.startsWith(`${href}/`);
  return <Apparence href={href} libelle={libelle} actif={actif} />;
}

/**
 * Même lien sans lire l'adresse : affiché le temps que la page arrive (repli de
 * <Suspense>). Avec cacheComponents, lire l'URL hors de <Suspense> bloquerait
 * le pré-rendu de la page.
 */
export function LienMenuStatique({ href, libelle }: { href: Rubrique; libelle: string }) {
  return <Apparence href={href} libelle={libelle} actif={false} />;
}

function Apparence({ href, libelle, actif }: { href: Rubrique; libelle: string; actif: boolean }) {
  const Icone = ICONES_RUBRIQUES[href];
  const lien = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    // Sur téléphone, le menu défile à l'horizontale : on amène la rubrique active à l'écran
    if (actif) lien.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [actif]);
  return (
    <Link
      ref={lien}
      href={href}
      aria-current={actif ? "page" : undefined}
      className={cn(
        "relative flex min-h-11 items-center gap-3 rounded-lg px-3 whitespace-nowrap transition-colors",
        actif ? "bg-brun-800 font-semibold text-white" : "text-white/80 hover:bg-brun-800 hover:text-white",
      )}
    >
      {actif && <span aria-hidden className="absolute inset-y-2 left-0 w-1 rounded-r bg-orange-clair" />}
      <Icone aria-hidden className={cn("size-5 shrink-0", actif ? "text-orange-clair" : "text-white/60")} />
      {libelle}
    </Link>
  );
}
