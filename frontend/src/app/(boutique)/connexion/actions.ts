"use server";

import { redirect } from "next/navigation";
import { API_URL_SERVEUR, messageErreur } from "@/lib/api";
import { enregistrerJetons, enTeteAdresseVisiteur, fermerSession, suiteConnexion, type EtapeDoubleAuth, type Jetons } from "@/lib/session";
import type { EtatFormulaire, Utilisateur } from "@/lib/types";

const texte = (f: FormData, cle: string) => String(f.get(cle) ?? "").trim();

/** Une adresse de retour interne au site seulement (« /commande »), jamais un autre site. */
function retourSur(f: FormData): string {
  const suite = texte(f, "suite");
  return suite.startsWith("/") && !suite.startsWith("//") ? suite : "/compte";
}

async function appeler(chemin: string, corps: object): Promise<Response | null> {
  try {
    return await fetch(`${API_URL_SERVEUR}${chemin}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await enTeteAdresseVisiteur()) },
      body: JSON.stringify(corps),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    return null;
  }
}

export async function connecterClient(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const reponse = await appeler("/api/auth/connexion", {
    email: texte(f, "email"),
    mot_de_passe: String(f.get("mot_de_passe") ?? ""),
  });
  if (!reponse) return { erreur: "Le service est indisponible. Réessayez dans quelques minutes." };
  if (reponse.status === 429) return { erreur: "Trop de tentatives. Réessayez dans 15 minutes." };
  if (reponse.status === 422) return { erreur: "Saisissez une adresse e-mail valide." };
  if (!reponse.ok) return { erreur: "E-mail ou mot de passe incorrect." };

  const corps = (await reponse.json()) as Jetons | EtapeDoubleAuth;
  // Double authentification : seuls les comptes de l'équipe l'ont (D-034)
  if ("double_authentification" in corps) redirect(await suiteConnexion(corps, "/admin"));
  const jetons = corps;
  await enregistrerJetons(jetons);
  // Un membre de l'équipe qui se connecte ici est envoyé vers son back-office
  const moi = await fetch(`${API_URL_SERVEUR}/api/auth/moi`, {
    headers: { Authorization: `Bearer ${jetons.jeton_acces}` },
    cache: "no-store",
  });
  const role = moi.ok ? ((await moi.json()) as Utilisateur).role : "client";
  redirect(role === "client" ? retourSur(f) : "/admin");
}

/**
 * Mot de passe trop faible (D-033) : l'API le refuse dans un validateur de MODÈLE
 * (il compare le mot de passe au nom et à l'e-mail). Son erreur n'a donc pas de nom
 * de champ (`loc: ["body"]`), contrairement à un e-mail mal formé (`["body", "email"]`).
 */
async function erreurMotDePasse(reponse: Response): Promise<string | null> {
  try {
    const corps = (await reponse.json()) as { detail?: { loc?: unknown[]; msg?: string }[] };
    const erreur = Array.isArray(corps.detail) ? corps.detail.find((e) => e.loc?.length === 1) : undefined;
    return erreur?.msg ? erreur.msg.replace(/^Value error, /, "") : null;
  } catch {
    return null;
  }
}

export async function creerCompte(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const motDePasse = String(f.get("mot_de_passe") ?? "");
  const champs: Record<string, string> = {};
  if (texte(f, "nom_complet").length < 2) champs.nom_complet = "Indiquez votre nom.";
  if (!texte(f, "email").includes("@")) champs.email = "Saisissez une adresse e-mail valide.";
  if (motDePasse.length < 12) champs.mot_de_passe = "12 caractères minimum (une phrase courte fait très bien l'affaire).";
  if (Object.keys(champs).length > 0) return { champs };

  const reponse = await appeler("/api/compte/inscription", {
    nom_complet: texte(f, "nom_complet"),
    email: texte(f, "email"),
    telephone: texte(f, "telephone") || null,
    mot_de_passe: motDePasse,
    consentement_marketing: f.get("consentement_marketing") === "on",
  });
  if (!reponse) return { erreur: "Le service est indisponible. Réessayez dans quelques minutes." };
  if (reponse.status === 429) return { erreur: "Trop de comptes créés depuis cette connexion. Réessayez plus tard." };
  const motDePasseRefuse = reponse.status === 422 ? await erreurMotDePasse(reponse.clone()) : null;
  if (motDePasseRefuse) return { champs: { mot_de_passe: motDePasseRefuse } };
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  await enregistrerJetons((await reponse.json()) as Jetons);
  redirect(retourSur(f));
}

export async function deconnecterClient() {
  await fermerSession();
  redirect("/");
}

/** Ferme les sessions de TOUS les appareils du compte (D-032). */
export async function deconnecterClientPartout() {
  await fermerSession(true);
  redirect("/connexion");
}
