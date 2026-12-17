import Link from "next/link";
import { classesBouton } from "@/components/ui/classes";

export default function Introuvable() {
  return (
    <main className="mx-auto flex max-w-[720px] flex-1 flex-col items-center justify-center px-6 py-20 text-center">
      <p className="text-5xl font-bold text-orange-700">404</p>
      <h1 className="mt-4 text-2xl font-bold">Cette page n&apos;existe pas ou plus</h1>
      <p className="mt-3 text-ink-muted">Le produit a peut-être été retiré du catalogue.</p>
      <Link href="/boutique" className={`${classesBouton("primaire")} mt-6`}>
        Voir la boutique
      </Link>
    </main>
  );
}
