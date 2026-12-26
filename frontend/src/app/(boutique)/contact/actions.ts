"use server";

/**
 * Server Action : ce code s'exécute sur le serveur Next.js, appelé par le formulaire.
 * Il fonctionne même si le JavaScript du navigateur est désactivé.
 */
import { fetchApi, libererCorps, messageErreur } from "@/lib/api";
import { enTeteAdresseVisiteur } from "@/lib/session";
import type { EtatFormulaire } from "@/lib/types";

export async function envoyerMessage(_precedent: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  const donnees = {
    nom: String(formulaire.get("nom") ?? ""),
    email: String(formulaire.get("email") ?? "") || null,
    telephone: String(formulaire.get("telephone") ?? "") || null,
    sujet: String(formulaire.get("sujet") ?? "autre"),
    message: String(formulaire.get("message") ?? ""),
    consentement: formulaire.get("consentement") === "on",
    site_web: String(formulaire.get("site_web") ?? "") || null, // piège à robots
  };

  // Vérifications rapides côté serveur Next.js ; l'API revérifie tout (elle seule fait foi).
  const champs: Record<string, string> = {};
  if (donnees.nom.trim().length < 2) champs.nom = "Indiquez votre nom.";
  if (!donnees.email && !donnees.telephone) champs.email = "Indiquez un e-mail ou un téléphone.";
  if (donnees.message.trim().length < 10) champs.message = "Votre message est trop court (10 caractères minimum).";
  if (!donnees.consentement) champs.consentement = "Votre accord est nécessaire pour que nous vous répondions.";
  if (Object.keys(champs).length > 0) return { champs };

  try {
    const reponse = await fetchApi("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await enTeteAdresseVisiteur()) },
      body: JSON.stringify(donnees),
    });
    if (reponse.status === 429) {
      await libererCorps(reponse);
      return { erreur: "Trop de messages envoyés. Réessayez dans une heure." };
    }
    if (!reponse.ok) return { erreur: await messageErreur(reponse) };
    await libererCorps(reponse); // succès : la réponse de l'API ne nous apprend rien de plus
  } catch (erreur) {
    console.warn("Message de contact non transmis :", erreur instanceof Error ? erreur.message : erreur);
    return { erreur: "Le service est momentanément indisponible. Réessayez dans quelques minutes." };
  }
  return { succes: "Merci ! Votre message est bien reçu, nous vous répondons rapidement." };
}
