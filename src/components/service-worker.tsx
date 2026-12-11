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

// À la déconnexion : les pages gardées pour le hors ligne (passeport, check-in) appartiennent au compte qui part.
export async function viderPagesHorsLigne() {
  try {
    navigator.serviceWorker?.controller?.postMessage("vider-pages");
    if ("caches" in window) await caches.delete("agora-pages-v1");
  } catch {
    // Rien à vider.
  }
}
