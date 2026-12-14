import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// next/font télécharge la police au build et la sert depuis notre serveur :
// pas d'appel à Google au chargement de la page (exigence 6.1, connexion lente).
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // « %s » est remplacé par le titre de chaque page : « Boutique · EM2D Innovation »
  title: { default: "EM2D Innovation", template: "%s · EM2D Innovation" },
  description:
    "Écosystème technologique sénégalais : matériel informatique, réseaux, bureautique et solutions agricoles.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
