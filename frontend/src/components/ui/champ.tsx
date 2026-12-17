import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { CLASSES_CHAMP, CLASSES_LIBELLE } from "@/components/ui/classes";
import { TexteEtat } from "@/components/ui/texte-etat";

/**
 * Champ de formulaire accessible : le libellé est relié au champ (htmlFor/id),
 * et le message d'erreur est annoncé par les lecteurs d'écran (aria-describedby).
 */
type Commun = { libelle: string; erreur?: string; aide?: ReactNode; name: string };

function Enveloppe({ libelle, erreur, aide, name, children }: Commun & { children: ReactNode }) {
  return (
    <div>
      <label htmlFor={name} className={CLASSES_LIBELLE}>
        {libelle}
      </label>
      {children}
      {aide && !erreur && (
        <p id={`${name}-aide`} className="mt-1 text-sm text-ink-muted">
          {aide}
        </p>
      )}
      {erreur && (
        <TexteEtat type="erreur" id={`${name}-erreur`} className="mt-1 text-sm">
          {erreur}
        </TexteEtat>
      )}
    </div>
  );
}

function aria(name: string, erreur?: string, aide?: ReactNode) {
  return {
    "aria-invalid": erreur ? true : undefined,
    "aria-describedby": erreur ? `${name}-erreur` : aide ? `${name}-aide` : undefined,
  };
}

export function Champ({ libelle, erreur, aide, name, ...props }: Commun & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Enveloppe libelle={libelle} erreur={erreur} aide={aide} name={name}>
      <input id={name} name={name} className={CLASSES_CHAMP} {...aria(name, erreur, aide)} {...props} />
    </Enveloppe>
  );
}

export function ZoneTexte({
  libelle,
  erreur,
  aide,
  name,
  ...props
}: Commun & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Enveloppe libelle={libelle} erreur={erreur} aide={aide} name={name}>
      <textarea id={name} name={name} className={CLASSES_CHAMP} {...aria(name, erreur, aide)} {...props} />
    </Enveloppe>
  );
}

export function Liste({
  libelle,
  erreur,
  aide,
  name,
  children,
  ...props
}: Commun & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <Enveloppe libelle={libelle} erreur={erreur} aide={aide} name={name}>
      <select id={name} name={name} className={CLASSES_CHAMP} {...aria(name, erreur, aide)} {...props}>
        {children}
      </select>
    </Enveloppe>
  );
}

/** Message de résultat d'un formulaire, annoncé aux lecteurs d'écran (aria-live). */
export function Message({ erreur, succes }: { erreur?: string; succes?: string }) {
  return (
    <div aria-live="polite">
      {erreur && (
        <TexteEtat type="erreur" role="alert" className="rounded-lg bg-danger/10 px-4 py-3">{erreur}</TexteEtat>
      )}
      {succes && (
        <TexteEtat type="succes" className="rounded-lg bg-success/10 px-4 py-3">
          {succes}
        </TexteEtat>
      )}
    </div>
  );
}
