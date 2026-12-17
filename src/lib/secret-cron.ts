import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

// En-tête « Authorization: Bearer <secret> » comparé à temps constant. Les deux valeurs sont d'abord
// hachées : même longueur garantie, aucune exception sur un en-tête de longueur ou d'encodage inattendus.
export function autorisationValide(requete: Request, secret: string | undefined) {
  if (!secret) return false;
  const empreinte = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(empreinte(requete.headers.get("authorization") ?? ""), empreinte(`Bearer ${secret}`));
}
