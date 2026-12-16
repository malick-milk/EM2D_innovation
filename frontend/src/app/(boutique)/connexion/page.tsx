import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { parametre } from "@/lib/format";
import { FormulaireConnexion } from "./formulaires";

export const metadata: Metadata = { title: "Connexion", robots: { index: false } };

export default function PageConnexion({ searchParams }: PageProps<"/connexion">) {
  return (
    <div className="mx-auto w-full max-w-md px-6 py-12">
      <h1 className="text-3xl font-bold">Connexion</h1>
      <p className="mt-2 text-ink-muted">Retrouvez vos commandes et commandez plus vite.</p>
      <div className="mt-8 rounded-xl bg-white p-6">
        <Suspense fallback={<FormulaireConnexion />}>
          <AvecSuite searchParams={searchParams} />
        </Suspense>
      </div>
      <p className="mt-6 text-center">
        Pas encore de compte ?{" "}
        <Link href="/inscription" className="font-semibold text-orange-700 underline underline-offset-4">
          Créer un compte
        </Link>
      </p>
    </div>
  );
}

async function AvecSuite({ searchParams }: Pick<PageProps<"/connexion">, "searchParams">) {
  const suite = parametre((await searchParams).suite);
  return <FormulaireConnexion suite={suite} />;
}
