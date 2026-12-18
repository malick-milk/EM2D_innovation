import Link from "next/link";
import { cn } from "@/components/ui/classes";
import { ICONES } from "@/lib/icones";

const ETAPES = [
  { libelle: "Panier", lien: "/panier" },
  { libelle: "Coordonnées et livraison", lien: "/commande" },
  { libelle: "Confirmation", lien: null },
] as const;

/**
 * Fil des étapes d'achat, affiché sur le panier, la commande et la confirmation.
 *
 * Le client sait où il en est et combien il reste (« plus qu'une étape »), ce qui
 * réduit les abandons. Les étapes déjà franchies sont des liens (on peut revenir
 * au panier) ; les suivantes ne le sont pas (impossible de sauter la saisie).
 * aria-current="step" indique l'étape en cours aux lecteurs d'écran.
 */
export function EtapesAchat({ actuelle }: { actuelle: 1 | 2 | 3 }) {
  return (
    <nav aria-label="Étapes de la commande" className="mb-6">
      <ol className="flex items-center gap-2 text-sm">
        {ETAPES.map((etape, i) => {
          const numero = i + 1;
          const faite = numero < actuelle;
          const enCours = numero === actuelle;
          const pastille = (
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                faite && "bg-success text-white",
                enCours && "bg-orange-700 text-white",
                !faite && !enCours && "border border-trait bg-white text-ink-muted",
              )}
            >
              {faite ? <ICONES.ajoute aria-hidden className="size-4" /> : numero}
            </span>
          );
          // Sur téléphone, seul le libellé de l'étape en cours est écrit : les trois
          // ne tiendraient pas sur 360 px. Les autres restent lus par les lecteurs d'écran.
          const libelle = <span className={cn(enCours ? "font-semibold text-brun" : "sr-only text-ink-muted sm:not-sr-only")}>{etape.libelle}</span>;
          return (
            <li key={etape.libelle} aria-current={enCours ? "step" : undefined} className={cn("flex items-center gap-2", enCours && "min-w-0")}>
              {faite && etape.lien && actuelle < 3 ? (
                <Link href={etape.lien} className="flex items-center gap-2 hover:underline">
                  {pastille}
                  {libelle}
                </Link>
              ) : (
                <span className="flex items-center gap-2">
                  {pastille}
                  {libelle}
                </span>
              )}
              {numero < ETAPES.length && <span aria-hidden className={cn("h-px w-6 sm:w-10", faite ? "bg-success" : "bg-trait")} />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
