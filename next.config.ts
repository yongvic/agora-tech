import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  ...(process.env.AGORA_APERCU_LOCAL === "1" ? { distDir: ".next/apercu-local" } : {}),
  cacheComponents: true,
  partialPrefetching: true,
  // Réseau coupé pendant une navigation ou une action : Next.js attend et réessaie au lieu d'échouer.
  // Affiches d'événements : compressées sur l'appareil avant l'envoi, 4 Mo au plus (Vercel accepte 4,5 Mo).
  experimental: { useOffline: true, serverActions: { bodySizeLimit: "4mb" } },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          // Ne pas reprendre les chemins et paramètres internes comme référents dans les statistiques.
          { key: "Referrer-Policy", value: "strict-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
        ],
      },
      {
        // Le service worker n'est jamais mis en cache par le navigateur : une correction arrive tout de suite.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
