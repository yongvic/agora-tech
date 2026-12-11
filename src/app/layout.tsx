import type { Metadata } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import "./globals.css";
import { EnregistrementServiceWorker } from "@/components/service-worker";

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

// Applique le thème choisi (clair ou sombre) enregistré sur l'appareil, avant le premier affichage.
// La classe « js » permet de cacher les éléments à faire apparaître seulement quand JavaScript tourne.
const SCRIPT_THEME = `document.documentElement.classList.add("js");try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning : le script ci-dessous pose data-theme avant l'affichage (pas de flash).
    <html lang="fr" suppressHydrationWarning className={`${policeTexte.variable} ${policeTitre.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_THEME }} />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        <EnregistrementServiceWorker />
      </body>
    </html>
  );
}
