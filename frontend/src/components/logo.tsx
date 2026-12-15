import { cn } from "@/lib/utils";

/**
 * Logo EM²D Innovation (piste 2 « l'exposant », décision D-020, DESIGN_SYSTEM §8).
 *
 * Construction : « EM » + un carré terracotta portant un « 2 » blanc + « D », en
 * Space Grotesk 700. Le carré est calé en haut, comme un exposant : EM²D se lit
 * « EM au carré, D » et évoque la croissance.
 *
 * Toutes les mesures sont en « em » : le logo grandit ou rétrécit avec la taille de
 * police du parent. On choisit donc sa taille avec une classe text-… (ex. text-3xl).
 *
 * Accessibilité : les lecteurs d'écran lisent « EM2D Innovation » (role="img" +
 * aria-label), pas la suite de lettres découpée en morceaux.
 */
type Props = {
  /** « clair » sur fond blanc ou gris ; « sombre » sur fond Navy. */
  variante?: "clair" | "sombre";
  /** Ligne sous le mot : « INNOVATION » par défaut, « BACK-OFFICE »… ou null pour rien. */
  sousTitre?: string | null;
  className?: string;
};

export function Logo({ variante = "clair", sousTitre = "Innovation", className }: Props) {
  const sombre = variante === "sombre";
  return (
    <span
      role="img"
      aria-label={sousTitre ? `EM2D ${sousTitre}` : "EM2D"}
      className={cn("inline-flex flex-col items-start gap-[0.14em] leading-none", className)}
    >
      <span
        aria-hidden
        className={cn("flex items-start font-marque font-bold tracking-[-0.03em]", sombre ? "text-white" : "text-navy")}
      >
        <span>EM</span>
        {/* Le carré : 0,42 em de côté. Son texte fait 0,3 em, donc le côté vaut 1,4 de SON em. */}
        <span className="mx-[0.13em] mt-[0.09em] flex size-[1.4em] items-center justify-center rounded-[0.31em] bg-terracotta text-[0.3em] tracking-normal text-white">
          2
        </span>
        <span>D</span>
      </span>
      {sousTitre && (
        <span
          aria-hidden
          // max() : en petite taille, le sous-titre ne descend jamais sous 10 px (lisibilité)
          className={cn(
            "text-[max(0.22em,10px)] font-semibold tracking-[0.42em] uppercase",
            sombre ? "text-ciel-clair" : "text-bleu",
          )}
        >
          {sousTitre}
        </span>
      )}
    </span>
  );
}
