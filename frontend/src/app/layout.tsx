import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";

// next/font télécharge la police au build et la sert depuis notre serveur :
// pas d'appel à Google au chargement de la page (exigence 6.1, connexion lente).
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// Police du logo EM²D (D-020). Un seul poids (700) : le navigateur ne télécharge
// que ce qu'il affiche, environ 20 Ko.
const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: "700",
});

export const metadata: Metadata = {
  // « %s » est remplacé par le titre de chaque page : « Boutique · EM2D Innovation »
  title: { default: "EM2D Innovation", template: "%s · EM2D Innovation" },
  description:
    "Écosystème technologique sénégalais : matériel informatique, réseaux, bureautique et solutions agricoles.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${inter.variable} ${spaceGrotesk.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
