"use client";

import { useEffect } from "react";

// Enregistre le service worker (production seulement) : check-in et passeport utilisables sans réseau.
export function EnregistrementServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // Navigateur sans service worker : le site fonctionne normalement, sans mode hors ligne.
    });
  }, []);
  return null;
}

// Même nom que CACHE_PAGES dans public/sw.js (préfixe + version).
const PREFIXE_PAGES = "agora-pages-";
const CACHE_PAGES = `${PREFIXE_PAGES}v1`;

// À la déconnexion : les pages gardées pour le hors ligne (passeport, check-in) appartiennent au compte qui part.
// Tous les caches de pages sont vidés, quelle que soit leur version.
export async function viderPagesHorsLigne() {
  try {
    navigator.serviceWorker?.controller?.postMessage("vider-pages");
    if ("caches" in window) for (const nom of await caches.keys()) if (nom.startsWith(PREFIXE_PAGES)) await caches.delete(nom);
  } catch {
    // Rien à vider.
  }
}

// Une page atteinte par un lien interne (navigation douce) ne passe pas par le service worker :
// on la range explicitement dans le cache pour qu'elle se recharge sans réseau.
export function MiseEnCacheHorsLigne() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("caches" in window) || !navigator.onLine) return;
    caches
      .open(CACHE_PAGES)
      .then(async (cache) => {
        // Déjà gardée récemment (moins de 10 min) : pas de second téléchargement (data limitée).
        const deja = await cache.match(location.pathname);
        const date = deja?.headers.get("date");
        if (deja && date && Date.now() - new Date(date).getTime() < 10 * 60_000) return;
        const reponse = await fetch(location.pathname, { credentials: "same-origin", cache: "no-store" });
        if (reponse.ok && !reponse.redirected) await cache.put(location.pathname, reponse);
      })
      .catch(() => {
        // Sans cache disponible, la page reste utilisable en ligne.
      });
  }, []);
  return null;
}
