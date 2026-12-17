import "server-only";
import sharp from "sharp";
import { estUrlAffiche } from "@/lib/affiches-regles";
import { estUrlFichier, TAILLE_MAX_IMAGE } from "@/lib/fichiers-regles";

export async function lireImagePartage(url: string | null, type: "logo" | "affiche") {
  if (!url || !(type === "logo" ? estUrlFichier(url, "logos", ["jpg", "png", "webp"]) : estUrlAffiche(url))) return null;
  const u = new URL(url);
  if (u.port || u.username || u.password) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(2500), redirect: "error", next: { revalidate: 3600 } });
    const mime = r.headers.get("content-type")?.split(";")[0];
    if (!r.ok || !r.body || !mime || !["image/jpeg", "image/png", "image/webp"].includes(mime) ||
      Number(r.headers.get("content-length")) > TAILLE_MAX_IMAGE) return null;
    const morceaux: Uint8Array[] = [];
    const reader = r.body.getReader();
    let taille = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        taille += value.byteLength;
        if (taille > TAILLE_MAX_IMAGE) {
          await reader.cancel();
          return null;
        }
        morceaux.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    if (!taille) return null;
    return { donnees: Buffer.concat(morceaux), mime };
  } catch {
    return null;
  }
}

export async function imagePartage(url: string | null, type: "logo" | "affiche") {
  const image = await lireImagePartage(url, type);
  if (!image) return null;
  try {
    const png = await sharp(image.donnees, { limitInputPixels: 16_000_000 })
      .resize(type === "logo" ? 160 : 600, type === "logo" ? 160 : 800, { fit: "inside", withoutEnlargement: true })
      .png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}
