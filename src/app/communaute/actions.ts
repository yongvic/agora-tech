"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { extraireReseaux, schemaVitrine, TAG_COMMUNAUTES, tagCommunaute } from "@/lib/communautes";
import { exigerRole } from "@/lib/session";
import { synchroniserApres } from "@/lib/notion/sync";

export type EtatVitrine = { ok?: boolean; erreurs?: Record<string, string>; message?: string };

// Mise à jour de la vitrine par un de ses responsables (ou par l'admin IFT).
export async function mettreAJourVitrine(_etat: EtatVitrine, formData: FormData): Promise<EtatVitrine> {
  const { user, role } = await exigerRole("responsable", "admin_ift");
  const communauteId = String(formData.get("communauteId") ?? "");

  const communaute = await db.communaute.findFirst({
    where: role === "admin_ift" ? { id: communauteId } : { id: communauteId, responsables: { some: { userId: user.id } } },
    select: { id: true, slug: true, statut: true },
  });
  if (!communaute) {
    return { message: "Tu ne gères pas cette communauté." };
  }
  // Une communauté suspendue ou refusée n'est plus modifiable par ses responsables (l'admin garde la main).
  if (role !== "admin_ift" && communaute.statut !== "validee") {
    return { message: "Cette communauté est suspendue : contacte l'IFT pour la modifier." };
  }

  const resultat = schemaVitrine.safeParse({ ...Object.fromEntries(formData), themes: formData.getAll("themes").map(String) });
  if (!resultat.success) {
    const erreurs: Record<string, string> = {};
    for (const issue of resultat.error.issues as z.core.$ZodIssue[]) erreurs[String(issue.path[0])] ??= issue.message;
    return { erreurs };
  }
  const d = resultat.data;
  await db.communaute.update({
    where: { id: communaute.id },
    data: { description: d.description, themes: d.themes, siteWeb: d.siteWeb ?? null, reseaux: extraireReseaux(d) },
  });
  synchroniserApres();
  updateTag(TAG_COMMUNAUTES);
  updateTag(tagCommunaute(communaute.slug));
  return { ok: true };
}
