"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { TAG_COMMUNAUTES, tagCommunaute } from "@/lib/communautes";
import { rattacherContactExistant, rattacherResponsable } from "@/lib/responsables";
import { exigerRole } from "@/lib/session";
import { synchroniserApres } from "@/lib/notion/sync";

const schemaDecision = z.object({
  id: z.string().min(1),
  decision: z.enum(["valider", "refuser", "suspendre", "reactiver"]),
  motif: z.string().trim().max(500).optional(),
});

// Décision de l'IFT sur une communauté. Réservé à l'admin, vérifié ici.
export async function deciderCommunaute(formData: FormData) {
  const { user: admin } = await exigerRole("admin_ift");
  const { id, decision, motif } = schemaDecision.parse(Object.fromEntries(formData));

  const communaute = await db.communaute.findUnique({ where: { id }, select: { id: true, slug: true, statut: true, contactEmail: true } });
  if (!communaute) return;

  // Transitions autorisées uniquement (une candidature refusée ne peut pas être suspendue, etc.).
  const transitions: Record<typeof decision, string[]> = {
    valider: ["candidature"],
    refuser: ["candidature"],
    suspendre: ["validee"],
    reactiver: ["suspendue", "refusee"],
  };
  if (!transitions[decision].includes(communaute.statut)) return;
  // Le motif est obligatoire (champ requis dans le formulaire) : sans motif, on ne fait rien.
  if (decision === "refuser" && !motif) return;

  const statut = { valider: "validee", refuser: "refusee", suspendre: "suspendue", reactiver: "validee" } as const;
  await db.communaute.update({
    where: { id },
    data: {
      statut: statut[decision],
      motifRefus: decision === "refuser" ? motif : decision === "reactiver" ? null : undefined,
      traiteeLe: new Date(),
      traiteePar: admin.id,
    },
  });
  if (statut[decision] === "validee") {
    await rattacherContactExistant(id, communaute.contactEmail);
  }

  synchroniserApres();
  updateTag(TAG_COMMUNAUTES);
  updateTag(tagCommunaute(communaute.slug));
  revalidatePath("/admin/communautes");
}

// Rattachement confirmé par l'admin : le compte dont l'email est celui du contact devient responsable.
// L'admin compare d'abord le nom et le téléphone du compte avec ceux de la candidature.
export async function confirmerRattachement(formData: FormData) {
  await exigerRole("admin_ift");
  const { communauteId, userId } = z.object({ communauteId: z.string().min(1), userId: z.string().min(1) }).parse(Object.fromEntries(formData));
  const communaute = await db.communaute.findUnique({ where: { id: communauteId }, select: { statut: true, contactEmail: true } });
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true } });
  // Seul le compte portant l'email déclaré peut être rattaché, et seulement à une communauté validée.
  if (!communaute || !user || communaute.statut !== "validee" || user.email !== communaute.contactEmail.toLowerCase()) return;
  await rattacherResponsable(communauteId, userId);
  revalidatePath("/admin/communautes");
}
