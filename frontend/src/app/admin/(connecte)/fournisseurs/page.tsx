import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiAdminJson, utilisateurConnecte } from "@/lib/session";
import type { Fournisseur } from "@/lib/types";
import { enregistrerFournisseur } from "../../actions";
import { FormulaireAction } from "../formulaire-action";
import { ChampsFournisseur } from "./champs-fournisseur";
import { EnTetePage } from "@/components/en-tete-page";
import { EtatVide } from "@/components/etat-vide";

export const metadata: Metadata = { title: "Fournisseurs" };

export default function PageFournisseurs() {
  return (
    <>
      <EnTetePage
        rubrique="/admin/fournisseurs"
        titre="Fournisseurs"
      />
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Contenu />
      </Suspense>
    </>
  );
}

async function Contenu() {
  const [fournisseurs, moi] = await Promise.all([apiAdminJson<Fournisseur[]>("/api/admin/fournisseurs"), utilisateurConnecte()]);
  const peutSaisir = moi.role === "gestionnaire" || moi.role === "administrateur";
  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_420px]">
      <section className="rounded-xl bg-white p-6">
        {fournisseurs.length === 0 ? (
          <p className="text-center">
            <EtatVide>Aucun fournisseur pour l&apos;instant.</EtatVide>
          </p>
        ) : (
          <Table>
            <TableCaption className="sr-only">{fournisseurs.length} fournisseurs</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>Nom</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead className="text-right">Délai</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {fournisseurs.map((f) => (
                <TableRow key={f.id}>
                  <TableCell>
                    <Link href={`/admin/fournisseurs/${f.id}`} className="font-semibold hover:text-orange-700">
                      {f.nom}
                    </Link>
                    {!f.actif && (
                      <Badge variant="outline" className="ml-2">
                        Inactif
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>{[f.contact, f.telephone].filter(Boolean).join(" · ") || "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{f.delai_moyen_jours !== null ? `${f.delai_moyen_jours} j` : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
      {peutSaisir && (
        <section className="h-fit rounded-xl bg-white p-6">
          <h2 className="text-lg font-semibold">Nouveau fournisseur</h2>
          <FormulaireAction action={enregistrerFournisseur} bouton="Ajouter le fournisseur" className="mt-4 space-y-4">
            <ChampsFournisseur />
          </FormulaireAction>
        </section>
      )}
    </div>
  );
}
