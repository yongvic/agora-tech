// Règles des fichiers envoyés, sans dépendance serveur (testées à part).

const HOTE_BLOB = /^[a-z0-9]+\.(public|private)\.blob\.vercel-storage\.com$/;

// Seules les adresses de nos propres fichiers sont acceptées dans un formulaire (dossier attendu, nom aléatoire).
export function estUrlFichier(valeur: unknown, dossier: "logos" | "photos" | "conventions", extensions: string[]): valeur is string {
  if (typeof valeur !== "string" || valeur.length > 300) return false;
  try {
    const u = new URL(valeur);
    const ext = extensions.join("|");
    return (
      u.protocol === "https:" &&
      HOTE_BLOB.test(u.hostname) &&
      (dossier === "conventions" || u.hostname.includes(".public.")) &&
      new RegExp(`^/${dossier}/[A-Za-z0-9_-]+(-[A-Za-z0-9]+)?\\.(${ext})$`).test(u.pathname) &&
      !u.search &&
      !u.hash
    );
  } catch {
    return false;
  }
}

export const IMAGES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
export const TAILLE_MAX_IMAGE = 3 * 1024 * 1024;
export const TAILLE_MAX_PDF = 3.5 * 1024 * 1024; // envoi par action serveur : 4 Mo au plus (limite Vercel 4,5 Mo)
