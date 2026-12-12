"use server";

import { revalidatePath, updateTag } from "next/cache";
import { db } from "@/lib/db";
import { schemaOpportunite, slugOpportunite, TAG_OPPORTUNITES } from "@/lib/opportunites";
import { exigerRole } from "@/lib/session";

export type EtatOpportunite = { ok?: boolean; erreurs?: Record<string, string>; message?: string };

// Publiée par l'IFT, ou par un partenaire validé (en son nom).
async function auteur() {
  const { user, role } = await exigerRole("admin_ift", "partenaire", "responsable");
  if (role === "admin_ift") return { userId: user.id, partenaireId: null as string | null, admin: true };
  const p = await db.partenaire.findUnique({ where: { userId: user.id }, select: { id: true, statut: true } });
  if (!p || p.statut !== "valide") return null;
  return { userId: user.id, partenaireId: p.id, admin: false };
}

export async function publierOpportunite(_e: EtatOpportunite, formData: FormData): Promise<EtatOpportunite> {
  const a = await auteur();
  if (!a) return { message: "Votre compte partenaire doit d'abord être validé par l'IFT." };
  const r = schemaOpportunite.safeParse({
    ...Object.fromEntries(formData),
    themes: formData.getAll("themes").map(String),
    situations: formData.getAll("situations").map(String),
    communautesCiblees: formData.getAll("communautesCiblees").map(String),
  });
  if (!r.success) {
    const erreurs: Record<string, string> = {};
    for (const i of r.error.issues) erreurs[String(i.path[0])] ??= i.message;
    return { erreurs, message: "Vérifie les champs signalés." };
  }
  const d = r.data;
  // Seules des communautés existantes peuvent être ciblées.
  const communautesCiblees = d.communautesCiblees.length
    ? (await db.communaute.findMany({ where: { id: { in: d.communautesCiblees }, statut: "validee" }, select: { id: true } })).map((c) => c.id)
    : [];
  await db.opportunite.create({
    data: {
      slug: await slugOpportunite(d.titre),
      titre: d.titre,
      type: d.type,
      description: d.description,
      themes: d.themes,
      situations: d.situations,
      communautesCiblees,
      lien: d.lien ?? null,
      dateLimite: d.dateLimite ? new Date(`${d.dateLimite}T00:00:00Z`) : null,
      publieePar: a.userId,
      partenaireId: a.partenaireId,
    },
  });
  updateTag(TAG_OPPORTUNITES);
  revalidatePath(a.admin ? "/admin/opportunites" : "/partenaire");
  return { ok: true };
}

// Retirer une opportunité : l'IFT pour toutes, un partenaire pour les siennes.
export async function retirerOpportunite(formData: FormData) {
  const a = await auteur();
  if (!a) return;
  const id = String(formData.get("id") ?? "");
  await db.opportunite.updateMany({ where: { id, ...(a.admin ? {} : { partenaireId: a.partenaireId }) }, data: { statut: "retiree" } });
  updateTag(TAG_OPPORTUNITES);
  revalidatePath(a.admin ? "/admin/opportunites" : "/partenaire");
}
