import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/db";
import { PRESENCE_VERIFIEE } from "@/lib/presences";

// Chiffres de la page d'accueil : toujours calculés sur les vraies données, jamais saisis.
// Seuls des totaux sortent d'ici. Mis en cache (une heure), vidés aux publications et validations.
export async function chiffresAccueil() {
  "use cache";
  cacheTag("evenements", "communautes");
  cacheLife("hours");
  const [communautes, evenements, participants, attestations] = await Promise.all([
    db.communaute.count({ where: { statut: "validee" } }),
    db.evenement.count({ where: { statut: "publie" } }),
    db.presence.findMany({ where: { ...PRESENCE_VERIFIEE, evenement: { statut: "publie" } }, distinct: ["userId"], select: { userId: true } }).then((p) => p.length),
    db.attestation.count({ where: { evenement: { statut: "publie" } } }),
  ]);
  return { communautes, evenements, participants, attestations };
}
