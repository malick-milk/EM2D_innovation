import { Suspense } from "react";
import { lireEtatSante } from "@/lib/api";

// Page provisoire de l'étape 0 : elle montre la palette appliquée et vérifie que
// le frontend parle bien au backend. Le vrai site arrive à l'étape 1.
// Palette D-014 : structure inspirée de LDLC, identité EM2D (voir DESIGN_SYSTEM.md).

const LIBELLES_SERVICES: Record<string, string> = {
  base_de_donnees: "Base de données (PostgreSQL)",
  cache: "Cache (Redis)",
};

// Cartes de catégories pastel, comme sur LDLC : le fond change, le texte reste Navy.
const DOMAINES = [
  { titre: "Informatique", texte: "Ordinateurs, SSD, accessoires.", fond: "bg-ciel-100" },
  { titre: "Réseaux", texte: "Routeurs, switchs, équipements.", fond: "bg-lavande" },
  { titre: "Bureautique", texte: "Imprimantes, onduleurs, consommables.", fond: "bg-cream" },
  { titre: "Agriculture", texte: "Équipements, semences, matériel.", fond: "bg-terracotta-100" },
];

export default function Accueil() {
  return (
    <main className="flex flex-1 flex-col">
      <section className="bg-navy text-white">
        <div className="mx-auto max-w-[1200px] px-6 py-24">
          {/* Pastille sur fond Navy : le Sable remplace l'or des promotions de LDLC. */}
          <p className="inline-flex rounded-full bg-sand px-3 py-1 text-sm font-semibold tracking-wide text-navy uppercase">
            Étape 0 · socle technique
          </p>
          <h1 className="mt-4 max-w-2xl text-3xl font-bold sm:text-4xl">
            EM2D Innovation
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-white/80">
            Écosystème technologique sénégalais : commerce, services numériques,
            réseau et agriculture intelligente.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {/* Action principale : bouton Bleu, texte blanc (8,22:1). */}
            <a
              href="http://localhost:8000/docs"
              className="inline-flex min-h-11 items-center rounded-full bg-bleu px-6 font-semibold text-white hover:bg-bleu-700"
            >
              Documentation de l&apos;API
            </a>
            {/* Action secondaire sur fond Navy : bouton blanc, texte Navy. */}
            <a
              href="http://localhost:8000/api/sante"
              className="inline-flex min-h-11 items-center rounded-full bg-white px-6 font-semibold text-navy hover:bg-ciel-100"
            >
              État de l&apos;API
            </a>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1200px] px-6 py-16">
        <h2 className="text-2xl font-semibold">Nos domaines</h2>
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {DOMAINES.map((d) => (
            <article key={d.titre} className={`rounded-xl p-6 ${d.fond}`}>
              <h3 className="text-lg font-semibold">{d.titre}</h3>
              <p className="mt-2 text-navy/80">{d.texte}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1200px] px-6 pb-16">
        <div className="rounded-xl bg-white p-6">
          <h2 className="text-2xl font-semibold">État de la plateforme</h2>
          {/* La page s'affiche tout de suite ; l'état arrive dès que l'API a répondu. */}
          <Suspense fallback={<p className="mt-4 text-ink-muted">Vérification en cours…</p>}>
            <EtatPlateforme />
          </Suspense>
        </div>
      </section>
    </main>
  );
}

async function EtatPlateforme() {
  const etat = await lireEtatSante();

  if (etat === null) {
    return (
      <p className="mt-4 font-semibold text-danger">
        Erreur : l&apos;API ne répond pas. Vérifiez que le service « backend » est démarré.
      </p>
    );
  }

  return (
    <ul className="mt-4 space-y-2">
      <LigneEtat nom="API (FastAPI)" etat="ok" />
      {Object.entries(etat.services).map(([nom, valeur]) => (
        <LigneEtat key={nom} nom={LIBELLES_SERVICES[nom] ?? nom} etat={valeur} />
      ))}
    </ul>
  );
}

function LigneEtat({ nom, etat }: { nom: string; etat: string }) {
  const ok = etat === "ok";
  // Règle du design system : l'état est dit en toutes lettres, pas seulement en couleur.
  return (
    <li className="flex items-center gap-3">
      <span
        className={`rounded-md px-2 py-0.5 text-sm font-semibold text-white ${ok ? "bg-success" : "bg-danger"}`}
      >
        {ok ? "Opérationnel" : "Indisponible"}
      </span>
      <span>{nom}</span>
    </li>
  );
}
