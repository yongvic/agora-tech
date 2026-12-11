// Règles des affiches, sans dépendance serveur (testées à part, utilisables partout).

export const FORMATS_AFFICHE = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
export const TAILLE_MAX_AFFICHE = 3 * 1024 * 1024;

// Seules les adresses de nos propres affiches sont acceptées dans un formulaire : https, espace public
// Vercel Blob, dossier affiches/. Une adresse quelconque collée par quelqu'un est ignorée.
export function estUrlAffiche(valeur: unknown): valeur is string {
  if (typeof valeur !== "string" || valeur.length > 300) return false;
  try {
    const u = new URL(valeur);
    return (
      u.protocol === "https:" &&
      /^[a-z0-9]+\.public\.blob\.vercel-storage\.com$/.test(u.hostname) &&
      /^\/affiches\/[A-Za-z0-9_-]+(-[A-Za-z0-9]+)?\.(jpg|png|webp)$/.test(u.pathname) &&
      !u.search &&
      !u.hash
    );
  } catch {
    return false;
  }
}
