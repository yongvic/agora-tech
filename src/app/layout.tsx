import type { Metadata } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import "./globals.css";

const policeTexte = Barlow({
  variable: "--police-texte",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const policeTitre = Barlow_Condensed({
  variable: "--police-titre",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

export const metadata: Metadata = {
  title: {
    default: "Agora Tech · Institut français du Togo",
    template: "%s · Agora Tech",
  },
  description:
    "La place des communautés tech de Lomé : événements, communautés et impact, avec l'Institut français du Togo.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${policeTexte.variable} ${policeTitre.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
