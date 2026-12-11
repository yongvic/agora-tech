// Service worker d'Agora Tech : l'écran de check-in et le passeport (QR) restent utilisables sans réseau.
// Volontairement minimal : seules ces deux pages et les fichiers statiques sont gardés sur le téléphone.
// Jamais d'appel /api ni de requête autre que GET en cache. La déconnexion vide le cache des pages.
const VERSION = "v1"; // à changer en même temps que CACHE_PAGES dans src/components/service-worker.tsx
const CACHE_STATIQUE = `agora-statique-${VERSION}`;
const CACHE_PAGES = `agora-pages-${VERSION}`;
const PAGES_HORS_LIGNE = [/^\/communaute\/checkin\/[^/]+\/?$/, /^\/mon-espace\/passeport\/?$/];

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (evenement) => {
  evenement.waitUntil(
    (async () => {
      const gardes = [CACHE_STATIQUE, CACHE_PAGES];
      for (const nom of await caches.keys()) if (!gardes.includes(nom)) await caches.delete(nom);
      await self.clients.claim();
    })(),
  );
});

// Message envoyé par la page à la déconnexion : les pages gardées appartiennent à la personne connectée.
self.addEventListener("message", (evenement) => {
  if (evenement.data === "vider-pages") evenement.waitUntil(caches.delete(CACHE_PAGES));
});

self.addEventListener("fetch", (evenement) => {
  const requete = evenement.request;
  if (requete.method !== "GET") return;
  const url = new URL(requete.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  // Fichiers statiques versionnés par Next (noms uniques) : le cache d'abord.
  if (url.pathname.startsWith("/_next/static/")) {
    evenement.respondWith(
      caches.open(CACHE_STATIQUE).then(async (cache) => {
        const enCache = await cache.match(requete);
        if (enCache) return enCache;
        const reponse = await fetch(requete);
        if (reponse.ok) cache.put(requete, reponse.clone());
        return reponse;
      }),
    );
    return;
  }

  // Check-in et passeport : le réseau d'abord (données fraîches), la dernière version gardée sans réseau.
  if (requete.mode === "navigate" && PAGES_HORS_LIGNE.some((motif) => motif.test(url.pathname))) {
    evenement.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_PAGES);
        try {
          const reponse = await fetch(requete);
          // Une redirection (session expirée) ou une erreur ne remplace pas la bonne version gardée.
          if (reponse.ok && !reponse.redirected) await cache.put(url.pathname, reponse.clone());
          return reponse;
        } catch {
          const enCache = await cache.match(url.pathname);
          return enCache ?? pageHorsLigne();
        }
      })(),
    );
  }
});

function pageHorsLigne() {
  return new Response(
    `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Hors ligne · Agora Tech</title>
<body style="font-family:Arial,sans-serif;background:#14213D;color:#F7F3EC;padding:32px;line-height:1.5">
<h1 style="font-size:24px">Pas de réseau</h1>
<p>Cette page n'a pas encore été ouverte sur ce téléphone avec du réseau. Ouvre-la une fois connecté·e : elle restera ensuite disponible hors ligne.</p>
</body></html>`,
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}
