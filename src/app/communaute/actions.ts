"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { extraireReseaux, schemaVitrine, TAG_COMMUNAUTES, tagCommunaute } from "@/lib/communautes";
import { exigerRole } from "@/lib/session";
import { synchroniserApres } from "@/lib/notion/sync";
import { TAG_EVENEMENTS } from "@/lib/evenements";
import { enregistrerPublic, supprimerFichier } from "@/lib/fichiers";
import { IMAGES } from "@/lib/fichiers-regles";
import { depasse, MINUTE } from "@/lib/limite";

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

// ---------- Logo de la communauté ----------

export type EtatLogo = { ok?: boolean; message?: string };

export async function changerLogo(_e: EtatLogo, formData: FormData): Promise<EtatLogo> {
  const { user, role } = await exigerRole("responsable", "admin_ift");
  const communauteId = String(formData.get("communauteId") ?? "");
  const c = await db.communaute.findFirst({
    where: role === "admin_ift" ? { id: communauteId } : { id: communauteId, statut: "validee", responsables: { some: { userId: user.id } } },
    select: { id: true, slug: true, logo: true },
  });
  if (!c) return { message: "Tu ne gères pas cette communauté." };
  if (await depasse(`logo:${user.id}`, 20, 60 * MINUTE)) return { message: "Trop d'envois en une heure. Réessaie plus tard." };

  if (formData.get("retirer") === "oui") {
    await db.communaute.update({ where: { id: c.id }, data: { logo: null } });
    await supprimerFichier(c.logo);
  } else {
    const fichier = formData.get("logo");
    if (!(fichier instanceof File) || fichier.size === 0) return { message: "Choisis une image." };
    const ext = IMAGES[fichier.type as keyof typeof IMAGES];
    if (!ext) return { message: "Format non reconnu : JPG, PNG ou WebP." };
    if (fichier.size > 1024 * 1024) return { message: "Logo trop lourd (1 Mo au maximum)." };
    const r = await enregistrerPublic("logos", fichier, ext);
    if (!r.ok) return { message: r.message };
    await db.communaute.update({ where: { id: c.id }, data: { logo: r.url } });
    await supprimerFichier(c.logo);
  }
  synchroniserApres();
  updateTag(TAG_COMMUNAUTES);
  updateTag(tagCommunaute(c.slug));
  updateTag(TAG_EVENEMENTS);
  revalidatePath("/communaute", "layout");
  return { ok: true, message: formData.get("retirer") === "oui" ? "Logo retiré." : "Logo enregistré." };
}
