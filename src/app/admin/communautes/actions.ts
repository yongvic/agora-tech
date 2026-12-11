"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { TAG_COMMUNAUTES, tagCommunaute } from "@/lib/communautes";
import { rattacherResponsable } from "@/lib/responsables";
import { deciderCommunaute } from "@/lib/decisions-communaute";
import { notifierAnnulationParSlug, notifierDecisionCommunaute } from "@/lib/canaux/notifications";
import { tagEvenement, TAG_EVENEMENTS } from "@/lib/evenements";
import { exigerRole } from "@/lib/session";
import { synchroniserApres } from "@/lib/notion/sync";

const schemaDecision = z.object({
  id: z.string().min(1),
  decision: z.enum(["valider", "refuser", "suspendre", "reactiver"]),
  motif: z.string().trim().max(500).optional(),
});

export type EtatDecisionCommunaute = { ok?: boolean; message?: string };

// Décision de l'IFT sur une communauté. Réservé à l'admin, vérifié ici.
export async function decider(_e: EtatDecisionCommunaute, formData: FormData): Promise<EtatDecisionCommunaute> {
  const { user: admin } = await exigerRole("admin_ift");
  const r = schemaDecision.safeParse(Object.fromEntries(formData));
  if (!r.success) return { message: "Données invalides (motif : 500 caractères maximum)." };
  const { id, decision, motif } = r.data;
  const evenementsAAnnuler = formData.getAll("annuler").map(String).filter(Boolean);
  const res = await deciderCommunaute(id, decision, admin.id, { motif, evenementsAAnnuler });
  revalidatePath("/admin/communautes");
  if (!res.ok) return { message: res.message };

  // « reactiver » depuis un refus valide aussi la communauté : le contact doit le savoir.
  if (decision === "refuser") await notifierDecisionCommunaute(id, "refusee");
  else if (decision === "valider" || (decision === "reactiver" && res.depuis === "refusee")) await notifierDecisionCommunaute(id, "validee");
  for (const slug of res.evenementsAnnules) {
    await notifierAnnulationParSlug(slug, true);
    updateTag(tagEvenement(slug));
  }
  synchroniserApres();
  updateTag(TAG_COMMUNAUTES);
  updateTag(tagCommunaute(res.slug));
  // L'agenda filtre sur le statut de la communauté : il doit être recalculé.
  updateTag(TAG_EVENEMENTS);
  if (res.nonAnnules > 0) {
    return { message: `Communauté suspendue. ${res.nonAnnules} événement(s) coché(s) n'ont pas été annulés : déjà annulés ou déjà commencés entre-temps.` };
  }
  return { ok: true };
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
