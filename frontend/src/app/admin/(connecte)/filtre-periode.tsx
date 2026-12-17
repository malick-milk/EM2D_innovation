import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Filtre « du … au … » en GET : la période reste dans l'URL, donc un lien
 * partagé ou le bouton « retour » retrouvent exactement la même vue.
 * Dates vides : l'API prend le mois en cours.
 */
export function FiltrePeriode({ debut, fin, children }: { debut?: string; fin?: string; children?: ReactNode }) {
  return (
    <form className="flex flex-wrap items-end gap-3">
      <div className="space-y-1">
        <Label htmlFor="debut">Du</Label>
        <Input id="debut" name="debut" type="date" defaultValue={debut} className="w-44" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="fin">Au</Label>
        <Input id="fin" name="fin" type="date" defaultValue={fin} className="w-44" />
      </div>
      {children}
      <button type="submit" className={buttonVariants({ variant: "outline" })}>
        Afficher
      </button>
    </form>
  );
}
