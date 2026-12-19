import type { BeforeSendEvent } from "@vercel/analytics/next";

const pagesPubliques = new Set([
  "/", "/agenda", "/communautes", "/conditions", "/confidentialite",
  "/intervenants", "/lieux", "/opportunites", "/partenaire/devenir", "/recherche", "/trophees",
]);
const fichesPubliques = /^\/(?:communautes|evenements|opportunites)\/[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function filtrerAudience(evenement: BeforeSendEvent): BeforeSendEvent | null {
  if (evenement.type !== "pageview") return null;

  let url: URL;
  try {
    url = new URL(evenement.url);
  } catch {
    return null;
  }

  const chemin = url.pathname.replace(/\/$/, "") || "/";
  if (!pagesPubliques.has(chemin) && !fichesPubliques.test(chemin)) return null;

  url.pathname = chemin;
  url.search = "";
  url.hash = "";
  return { ...evenement, url: url.href };
}
