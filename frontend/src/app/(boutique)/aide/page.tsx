import type { Metadata } from "next";
import Link from "next/link";
import { classesBouton } from "@/components/ui/classes";
import { ICONES } from "@/lib/icones";

export const metadata: Metadata = {
  title: "Aide",
  description: "Commander, payer, être livré, suivre sa commande : les réponses aux questions fréquentes.",
};

/*
 * Questions fréquentes (D-036). Chaque réponse décrit ce que le site fait VRAIMENT
 * (D-015, D-018, D-021…) : pas de promesse que la boutique ne tient pas encore.
 * <details> : chaque réponse s'ouvre au clic ou au clavier, sans JavaScript.
 */
const RUBRIQUES: { titre: string; icone: typeof ICONES.aide; questions: { q: string; r: React.ReactNode }[] }[] = [
  {
    titre: "Commander",
    icone: ICONES.panierAchat,
    questions: [
      {
        q: "Faut-il un compte pour commander ?",
        r: (
          <>
            Non. Vous pouvez commander sans compte : un lien de suivi vous est donné à la fin de la commande. Avec un{" "}
            <Link href="/inscription" className="text-orange-700 underline">
              compte
            </Link>
            , vous retrouvez en plus toutes vos commandes dans « Mon compte ».
          </>
        ),
      },
      {
        q: "Ma commande est-elle confirmée tout de suite ?",
        r: "Nous vous appelons pour la confirmer et convenir de la livraison. Les prix sont ceux affichés au moment de la commande.",
      },
      {
        q: "Un produit est en rupture de stock : que faire ?",
        r: (
          <>
            Il ne peut pas être commandé en ligne pour l&apos;instant.{" "}
            <Link href="/contact?sujet=produit" className="text-orange-700 underline">
              Écrivez-nous
            </Link>{" "}
            : nous vous dirons quand il revient, ou vous proposerons un équivalent.
          </>
        ),
      },
    ],
  },
  {
    titre: "Paiement",
    icone: ICONES.paiement,
    questions: [
      { q: "Quels moyens de paiement acceptez-vous ?", r: "Espèces à la livraison, Wave, Orange Money, virement et chèque." },
      {
        q: "Quand reçois-je ma facture ?",
        r: "La facture est émise à la livraison. Si vous avez un compte, vous la téléchargez en PDF depuis « Mon compte ».",
      },
    ],
  },
  {
    titre: "Livraison et suivi",
    icone: ICONES.livraison,
    questions: [
      {
        q: "Où livrez-vous ?",
        r: "À Dakar et dans les régions. Les frais dépendent de la zone, choisie au moment de la commande ; ils s'affichent avant de valider.",
      },
      {
        q: "Comment suivre ma commande ?",
        r: "Avec le lien de suivi reçu à la fin de la commande, ou dans « Mon compte » si vous étiez connecté en commandant.",
      },
    ],
  },
  {
    titre: "Entreprises",
    icone: ICONES.entreprise,
    questions: [
      {
        q: "Pouvez-vous établir un devis ?",
        r: (
          <>
            Oui, pour du matériel comme pour une installation (réseau, Wi-Fi, irrigation). Décrivez votre besoin dans le{" "}
            <Link href="/contact?sujet=entreprise" className="text-orange-700 underline">
              formulaire de devis
            </Link>
            . Voir aussi nos{" "}
            <Link href="/services" className="text-orange-700 underline">
              services
            </Link>
            .
          </>
        ),
      },
    ],
  },
];

export default function PageAide() {
  return (
    <div className="mx-auto w-full max-w-[820px] px-6 py-12">
      <h1 className="text-3xl font-bold">Aide</h1>
      <p className="mt-3 text-ink-muted">Les réponses aux questions les plus fréquentes. Vous ne trouvez pas la vôtre ? Écrivez-nous.</p>

      <div className="mt-8 space-y-8">
        {RUBRIQUES.map(({ titre, icone: Icone, questions }) => (
          <section key={titre} aria-labelledby={`aide-${titre}`}>
            <h2 id={`aide-${titre}`} className="flex items-center gap-2 text-xl font-bold">
              <Icone aria-hidden className="size-5 text-orange-700" />
              {titre}
            </h2>
            <div className="mt-3 divide-y divide-border rounded-xl bg-white">
              {questions.map(({ q, r }) => (
                <details key={q} className="group px-5">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                    {q}
                    <ICONES.deplier aria-hidden className="size-5 shrink-0 text-ink-muted transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="pb-5 leading-relaxed text-ink-muted">{r}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-10 flex flex-col items-start gap-4 rounded-xl bg-orange-100 p-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-3 font-semibold">
          <ICONES.conseil aria-hidden className="size-6 text-orange-700" />
          Une autre question ? Nous vous répondons rapidement.
        </p>
        <Link href="/contact" className={classesBouton("primaire")}>
          Nous contacter
        </Link>
      </div>
    </div>
  );
}
