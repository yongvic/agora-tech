import "server-only";
import { randomBytes } from "node:crypto";
import { put } from "@vercel/blob";
import { estUrlAffiche, FORMATS_AFFICHE, TAILLE_MAX_AFFICHE } from "@/lib/affiches-regles";

export { estUrlAffiche };

// Stockage des affiches d'événements dans Vercel Blob (espace public : une affiche est faite pour être vue).
// Production et démonstration ont chacune leur espace (jeton BLOB_READ_WRITE_TOKEN propre au projet).
export const stockageActif = Boolean(process.env.BLOB_READ_WRITE_TOKEN);

export type ResultatStockage = { ok: true; url: string } | { ok: false; message: string };

export async function enregistrerAffiche(fichier: File): Promise<ResultatStockage> {
  if (!stockageActif) return { ok: false, message: "L'envoi d'affiches n'est pas encore activé sur ce site." };
  const extension = FORMATS_AFFICHE[fichier.type as keyof typeof FORMATS_AFFICHE];
  if (!extension) return { ok: false, message: "Format non accepté : envoie une image JPG, PNG ou WebP." };
  if (fichier.size === 0) return { ok: false, message: "Le fichier est vide." };
  if (fichier.size > TAILLE_MAX_AFFICHE) return { ok: false, message: "Image trop lourde (3 Mo au maximum)." };
  try {
    // Nom aléatoire : une affiche envoyée mais jamais utilisée ne peut pas être devinée.
    const { url } = await put(`affiches/${randomBytes(12).toString("base64url")}.${extension}`, fichier, {
      access: "public",
      contentType: fichier.type,
      cacheControlMaxAge: 365 * 24 * 3600,
    });
    return { ok: true, url };
  } catch (e) {
    console.error("Envoi de l'affiche :", e instanceof Error ? e.message : e);
    return { ok: false, message: "L'affiche n'a pas pu être enregistrée. Réessaie dans un instant." };
  }
}
