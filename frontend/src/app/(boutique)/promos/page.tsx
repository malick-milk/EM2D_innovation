import type { Metadata } from "next";
import Link from "next/link";
import { classesBouton } from "@/components/ui/classes";
import { ICONES } from "@/lib/icones";

export const metadata: Metadata = {
  title: "Promos",
  description: "Les promotions en cours chez EM2D Innovation.",
};

/*
 * Promos (D-036). La boutique n'a pas encore de prix promotionnels (prix barré,
 * dates de début et de fin) : la page le dit franchement plutôt que d'afficher une
 * liste vide ou de fausses réductions. Elle listera les produits en promotion
 * quand cette fonction existera au back-office.
 */
export default function PagePromos() {
  return (
    <div className="mx-auto w-full max-w-[720px] px-6 py-16 text-center">
      <span className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-orange-100">
        <ICONES.promos aria-hidden className="size-8 text-orange-700" strokeWidth={1.75} />
      </span>
      <h1 className="mt-6 text-3xl font-bold">Aucune promotion en ce moment</h1>
      <p className="mt-3 text-ink-muted">
        Nos prix sont les mêmes pour tous et toute l&apos;année. Pour une commande en quantité, un devis peut vous faire bénéficier
        d&apos;un meilleur tarif.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/boutique?tri=recents" className={classesBouton("primaire")}>
          Voir les nouveautés
        </Link>
        <Link href="/contact?sujet=entreprise" className={classesBouton("secondaire")}>
          Demander un devis
        </Link>
      </div>
    </div>
  );
}
