"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { contexteVisiteur, envoyerMesure } from "@/lib/mesure";
import { API_URL_SERVEUR, libererCorps, messageErreur } from "@/lib/api";
import { lirePanier, viderPanier } from "@/lib/panier";
import { enTeteAdresseVisiteur, jetonAcces } from "@/lib/session";
import type { EtatFormulaire } from "@/lib/types";

const texte = (f: FormData, cle: string) => String(f.get(cle) ?? "").trim();

export async function passerCommande(_p: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const lignes = await lirePanier(); // le panier vient du cookie, pas du formulaire
  if (lignes.length === 0) return { erreur: "Votre panier est vide." };

  const entreprise = texte(f, "type_client") === "entreprise";
  const coordonnees = {
    type_client: entreprise ? "entreprise" : "particulier",
    nom: texte(f, "nom"),
    raison_sociale: entreprise ? texte(f, "raison_sociale") || null : null,
    ninea: entreprise ? texte(f, "ninea") || null : null,
    email: texte(f, "email") || null,
    telephone: texte(f, "telephone"),
    adresse: texte(f, "adresse"),
    ville: texte(f, "ville"),
    consentement_marketing: f.get("consentement_marketing") === "on",
  };

  // Vérifications rapides pour des messages clairs ; l'API revérifie tout.
  const champs: Record<string, string> = {};
  if (coordonnees.nom.length < 2) champs.nom = "Indiquez le nom de la personne à livrer.";
  if (!coordonnees.telephone) champs.telephone = "Le livreur a besoin d'un numéro pour vous joindre.";
  if (coordonnees.adresse.length < 5) champs.adresse = "Précisez l'adresse (quartier, rue, repère).";
  if (coordonnees.ville.length < 2) champs.ville = "Indiquez la ville.";
  if (entreprise && !coordonnees.raison_sociale) champs.raison_sociale = "Indiquez la raison sociale.";
  if (!f.get("zone_id")) champs.zone_id = "Choisissez une zone de livraison.";
  if (Object.keys(champs).length > 0) return { champs };

  // Client connecté : la commande est reliée à son compte (« Mes commandes »)
  const jeton = await jetonAcces();
  let reponse: Response;
  try {
    reponse = await fetch(`${API_URL_SERVEUR}/api/commandes`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}),
        ...(await enTeteAdresseVisiteur()),
      },
      body: JSON.stringify({
        lignes,
        zone_id: Number(f.get("zone_id")),
        coordonnees,
        notes: texte(f, "notes") || null,
        site_web: texte(f, "site_web") || null, // piège à robots
      }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return { erreur: "Le service est momentanément indisponible. Votre panier est conservé : réessayez." };
  }
  if (reponse.status === 429 || reponse.status === 401) {
    await libererCorps(reponse); // notre propre message : le corps ne sera pas lu (D-035)
    return {
      erreur: reponse.status === 429
        ? "Trop de commandes depuis cette connexion. Réessayez dans une heure."
        : "Votre session a expiré. Reconnectez-vous pour commander.",
    };
  }
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };

  const { jeton_suivi } = (await reponse.json()) as { jeton_suivi: string };
  await viderPanier();
  const contexte = await contexteVisiteur();
  after(() => envoyerMesure(contexte, { evenement: "commande", chemin: "/commande" }));
  redirect(`/suivi/${jeton_suivi}?nouvelle=1`);
}
