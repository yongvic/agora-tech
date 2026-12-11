import type { MetadataRoute } from "next";

// Site installable sur le téléphone (PWA) : le passeport et le check-in s'ouvrent comme une application.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Agora Tech · Institut français du Togo",
    short_name: "Agora Tech",
    description: "Les événements des communautés tech de Lomé, ton passeport et ton QR d'entrée.",
    start_url: "/mon-espace",
    display: "standalone",
    background_color: "#14213D",
    theme_color: "#14213D",
    lang: "fr",
    // Fabriquées par scripts/icones.mjs à partir du symbole d'Agora Tech.
    icons: [
      { src: "/icone.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icone-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icone-masquable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
