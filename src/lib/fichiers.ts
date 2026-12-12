import "server-only";
import { randomBytes } from "node:crypto";
import { del, get, put } from "@vercel/blob";

// Stockage des fichiers dans Vercel Blob (même espace que les affiches, un dossier par usage).
// Nom aléatoire : un fichier envoyé mais jamais utilisé ne peut pas être deviné.
export const stockageActif = Boolean(process.env.BLOB_READ_WRITE_TOKEN);

export type ResultatFichier = { ok: true; url: string } | { ok: false; message: string };

const nomAleatoire = (octets = 12) => randomBytes(octets).toString("base64url");

export async function enregistrerPublic(dossier: "logos" | "photos", fichier: File | Blob, extension: string): Promise<ResultatFichier> {
  if (!stockageActif) return { ok: false, message: "L'envoi de fichiers n'est pas encore activé sur ce site." };
  try {
    const { url } = await put(`${dossier}/${nomAleatoire()}.${extension}`, fichier, {
      access: "public",
      contentType: fichier.type,
      cacheControlMaxAge: 365 * 24 * 3600,
    });
    return { ok: true, url };
  } catch (e) {
    console.error(`Envoi (${dossier}) :`, e instanceof Error ? e.message : e);
    return { ok: false, message: "Le fichier n'a pas pu être enregistré. Réessaie dans un instant." };
  }
}

// Documents confidentiels (conventions signées) : jamais affichés tels quels, toujours servis par une route
// qui vérifie le rôle. Espace privé si le magasin Blob le permet ; sinon nom de 32 octets aléatoires,
// impossible à deviner, et l'adresse n'est jamais envoyée au navigateur.
export async function enregistrerPrive(dossier: "conventions", fichier: File, extension: string): Promise<ResultatFichier> {
  if (!stockageActif) return { ok: false, message: "L'envoi de documents n'est pas encore activé sur ce site." };
  const chemin = `${dossier}/${nomAleatoire(32)}.${extension}`;
  try {
    const { url } = await put(chemin, fichier, { access: "private", contentType: fichier.type });
    return { ok: true, url };
  } catch {
    try {
      const { url } = await put(chemin, fichier, { access: "public", contentType: fichier.type, cacheControlMaxAge: 0 });
      return { ok: true, url };
    } catch (e) {
      console.error(`Envoi (${dossier}) :`, e instanceof Error ? e.message : e);
      return { ok: false, message: "Le document n'a pas pu être enregistré. Réessaie dans un instant." };
    }
  }
}

// Suppression d'un ancien fichier (logo remplacé, photo retirée) : sans conséquence si elle échoue.
export async function supprimerFichier(url: string | null | undefined) {
  if (!url || !stockageActif) return;
  try {
    await del(url);
  } catch (e) {
    console.error("Suppression de fichier :", e instanceof Error ? e.message : e);
  }
}

export async function lireFichier(url: string) {
  const acces = new URL(url).hostname.includes(".private.") ? "private" : "public";
  const r = await get(url, { access: acces });
  if (!r || r.statusCode !== 200) return null;
  return { flux: r.stream, type: r.blob.contentType, taille: r.blob.size };
}
