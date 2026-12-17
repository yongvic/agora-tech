import "server-only";
import { db } from "@/lib/db";
import { annulerEvenementPublie } from "@/lib/demandes";
import { rattacherContactExistant } from "@/lib/responsables";
import type { StatutCommunaute } from "@/generated/prisma/client";

// Décisions de l'IFT sur une communauté. Chaque transition n'a lieu que depuis les statuts prévus,
// vérifiés dans la même écriture (deux admins qui cliquent en même temps ne se contredisent pas).
export type DecisionCommunaute = "valider" | "refuser" | "suspendre" | "reactiver";

const DEPUIS: Record<DecisionCommunaute, StatutCommunaute[]> = {
  valider: ["candidature"],
  refuser: ["candidature"],
  suspendre: ["validee"],
  reactiver: ["suspendue", "refusee"],
};
const VERS: Record<DecisionCommunaute, StatutCommunaute> = { valider: "validee", refuser: "refusee", suspendre: "suspendue", reactiver: "validee" };

export const MOTIF_SUSPENSION = "Communauté suspendue par l'Institut français du Togo.";

export type ResultatDecision = { ok: true; slug: string; depuis: StatutCommunaute; evenementsAnnules: string[]; nonAnnules: number } | { ok: false; message: string };

export async function deciderCommunaute(
  id: string,
  decision: DecisionCommunaute,
  adminId: string,
  options: { motif?: string; evenementsAAnnuler?: string[] } = {},
): Promise<ResultatDecision> {
  const motif = options.motif?.trim() || undefined;
  if (decision === "refuser" && !motif) return { ok: false, message: "Le motif du refus est obligatoire." };
  const communaute = await db.communaute.findUnique({ where: { id }, select: { slug: true, contactEmail: true, statut: true } });
  if (!communaute) return { ok: false, message: "Communauté introuvable." };

  const r = await db.communaute.updateMany({
    where: { id, statut: { in: DEPUIS[decision] } },
    data: {
      statut: VERS[decision],
      motifRefus: decision === "refuser" ? motif : decision === "reactiver" ? null : undefined,
      traiteeLe: new Date(),
      traiteePar: adminId,
    },
  });
  if (r.count === 0) return { ok: false, message: "Cette communauté a changé de statut entre-temps : recharge la page." };
  // Date de première validation : posée une seule fois, une réactivation ne la change pas.
  if (VERS[decision] === "validee") await db.communaute.updateMany({ where: { id, valideeLe: null }, data: { valideeLe: new Date() } });

  if (VERS[decision] === "validee") await rattacherContactExistant(id, communaute.contactEmail);

  // Suspension (décision du 10/12) : l'admin choisit quels événements à venir annuler ; les autres ont lieu normalement.
  const evenementsAnnules: string[] = [];
  let nonAnnules = 0;
  if (decision === "suspendre" && options.evenementsAAnnuler?.length) {
    const aAnnuler = await db.evenement.findMany({
      where: { id: { in: options.evenementsAAnnuler }, communauteId: id, statut: "publie", debut: { gt: new Date() }, demandeId: { not: null } },
      select: { demandeId: true },
    });
    for (const e of aAnnuler) {
      const a = await annulerEvenementPublie(e.demandeId!, { admin: true, motif: MOTIF_SUSPENSION });
      if (a.ok) evenementsAnnules.push(a.slug);
    }
    // Cochés mais pas annulés ici : déjà annulés, déjà commencés ou d'une autre communauté.
    nonAnnules = options.evenementsAAnnuler.length - evenementsAnnules.length;
  }
  return { ok: true, slug: communaute.slug, depuis: communaute.statut, evenementsAnnules, nonAnnules };
}
