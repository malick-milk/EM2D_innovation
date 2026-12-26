import type { Metadata } from "next";
import Link from "next/link";
import { classesBouton } from "@/components/ui/classes";
import { ICONES } from "@/lib/icones";
import { RAYONS } from "@/lib/rayons";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Services",
  description: "Conseil, installation réseau et Wi-Fi, maintenance informatique, installation d'irrigation : sur devis.",
};

/*
 * Services (D-036). La prise de rendez-vous et le suivi des interventions sont
 * prévus en V2 (module « services », ERP-12) : en attendant, chaque service se
 * demande par le formulaire de devis, qui arrive dans le back-office (Messages).
 */
const SERVICES = [
  {
    titre: "Conseil avant achat",
    texte: "Quel ordinateur pour votre usage, quel onduleur pour votre matériel ? Nous vous aidons à choisir, gratuitement.",
    rayon: "informatique",
    icone: ICONES.conseil,
    lien: { href: "/contact?sujet=produit", texte: "Demander conseil" },
  },
  {
    titre: "Réseau et Wi-Fi",
    texte: "Installation de routeurs, switchs et points d'accès pour un bureau, une boutique ou une maison, câblage compris.",
    rayon: "reseaux",
    icone: RAYONS.reseaux.icone,
    lien: { href: "/contact?sujet=entreprise", texte: "Demander un devis" },
  },
  {
    titre: "Maintenance informatique",
    texte: "Diagnostic, nettoyage, mise à niveau (SSD, mémoire), installation de logiciels et d'imprimantes.",
    rayon: "bureautique",
    icone: ICONES.services,
    lien: { href: "/contact?sujet=entreprise", texte: "Demander un devis" },
  },
  {
    titre: "Agriculture intelligente",
    texte: "Installation de kits d'irrigation goutte-à-goutte et de capteurs d'humidité du sol connectés.",
    rayon: "agriculture",
    icone: RAYONS.agriculture.icone,
    lien: { href: "/contact?sujet=entreprise", texte: "Demander un devis" },
  },
];

export default function PageServices() {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-6 py-12">
      <h1 className="text-3xl font-bold">Nos services</h1>
      <p className="mt-3 max-w-2xl text-ink-muted">
        Au-delà du matériel, nous l&apos;installons et l&apos;entretenons, à Dakar et dans les régions. Chaque intervention fait
        l&apos;objet d&apos;un devis gratuit.
      </p>

      <ul className="mt-8 grid gap-5 sm:grid-cols-2">
        {SERVICES.map(({ titre, texte, rayon, icone: Icone, lien }) => {
          const visuel = RAYONS[rayon];
          return (
            <li key={titre} className="flex flex-col rounded-xl bg-white p-6">
              <span className={cn("flex size-12 items-center justify-center rounded-xl", visuel.fond)}>
                <Icone aria-hidden className={cn("size-6", visuel.accent)} />
              </span>
              <h2 className="mt-4 text-lg font-bold">{titre}</h2>
              <p className="mt-2 flex-1 leading-relaxed text-ink-muted">{texte}</p>
              <Link href={lien.href} className="mt-4 flex items-center gap-1 font-semibold text-orange-700 hover:underline">
                {lien.texte}
                <span className="sr-only"> : {titre}</span>
                <ICONES.voirPlus aria-hidden className="size-4" />
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="mt-10 flex flex-col items-start gap-4 rounded-xl bg-brun p-6 text-white sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-3 font-semibold">
          <ICONES.entreprise aria-hidden className="size-6 text-orange-clair" />
          Un projet pour votre entreprise ? Décrivez-le, nous revenons vers vous avec un devis.
        </p>
        <Link href="/contact?sujet=entreprise" className={classesBouton("primaire")}>
          Demander un devis
        </Link>
      </div>
    </div>
  );
}
