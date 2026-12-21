"use server";

/**
 * Server Actions de la double authentification (D-034) : « Mon compte » et la
 * réinitialisation par un administrateur. Comme ailleurs, l'API décide de tout.
 */
import { refresh } from "next/cache";
import { libererCorps, messageErreur } from "@/lib/api";
import { apiAdmin } from "@/lib/session";
import type { EtatDoubleAuth, EtatFormulaire } from "@/lib/types";

const BASE = "/api/auth/double-authentification";
const texte = (f: FormData, cle: string) => String(f.get(cle) ?? "").trim();

function envoyer(chemin: string, corps?: object): Promise<Response> {
  return apiAdmin(chemin, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: corps ? JSON.stringify(corps) : undefined,
  });
}

export async function preparerDoubleAuth(): Promise<EtatDoubleAuth> {
  const reponse = await envoyer(`${BASE}/preparer`);
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  const { secret, qr_svg } = (await reponse.json()) as { secret: string; qr_svg: string };
  // Le SVG devient une image data: : pas de HTML injecté dans la page (react/no-danger),
  // et la politique de sécurité du contenu autorise déjà img-src data: (D-031).
  const qr = `data:image/svg+xml;base64,${Buffer.from(qr_svg).toString("base64")}`;
  return { qr, secret };
}

export async function activerDoubleAuth(precedent: EtatDoubleAuth, f: FormData): Promise<EtatDoubleAuth> {
  const reponse = await envoyer(`${BASE}/activer`, { code: texte(f, "code") });
  // En cas d'erreur, on garde le QR code affiché pour réessayer
  if (!reponse.ok) return { ...precedent, erreur: await messageErreur(reponse) };
  return { codes: ((await reponse.json()) as { codes: string[] }).codes };
}

export async function regenererCodes(_p: EtatDoubleAuth, f: FormData): Promise<EtatDoubleAuth> {
  const reponse = await envoyer(`${BASE}/codes-secours`, { code: texte(f, "code") });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  return { codes: ((await reponse.json()) as { codes: string[] }).codes };
}

export async function desactiverDoubleAuth(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const reponse = await envoyer(`${BASE}/desactiver`, {
    mot_de_passe: String(f.get("mot_de_passe") ?? ""),
    code: texte(f, "code"),
  });
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  await libererCorps(reponse); // succès : le corps ne nous apprend rien de plus (D-035)
  refresh();
  return { succes: "Double authentification désactivée." };
}

/** Administrateur : téléphone ET codes de secours perdus par un collègue. */
export async function reinitialiserDoubleAuth(f: FormData) {
  await envoyer(`/api/admin/utilisateurs/${texte(f, "id")}/double-authentification/reinitialiser`);
  refresh();
}
