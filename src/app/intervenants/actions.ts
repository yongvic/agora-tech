"use server";

import { revalidatePath, updateTag } from "next/cache";
import { db } from "@/lib/db";
import { intervenantParJeton, TAG_INTERVENANTS, tagIntervenant } from "@/lib/intervenants";
import { depasse, MINUTE } from "@/lib/limite";

// Réponse de l'intervenant, depuis le lien personnel reçu par email (sans compte).
export async function repondreAccord(formData: FormData) {
  const jeton = String(formData.get("jeton") ?? "");
  const choix = String(formData.get("choix") ?? "");
  if (await depasse(`accord:${jeton.slice(0, 12)}`, 20, 60 * MINUTE)) return;
  const i = await intervenantParJeton(jeton);
  if (!i) return;
  const statut = choix === "accepter" ? "public" : choix === "refuser" ? (i.statut === "public" ? "retire" : "refuse") : null;
  if (!statut) return;
  // Un refus ou un retrait n'est pas une suppression : la communauté voit la réponse et ne relance pas.
  await db.intervenant.update({ where: { id: i.id }, data: { statut, consentementLe: statut === "public" ? new Date() : null } });
  updateTag(TAG_INTERVENANTS);
  updateTag(tagIntervenant(i.slug));
  revalidatePath(`/intervenants/accord/${jeton}`);
}
