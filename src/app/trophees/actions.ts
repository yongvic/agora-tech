"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { lireSession, exigerRole, profilComplet } from "@/lib/session";
import { calculerPreselection, peutVoter } from "@/lib/trophees";

// Vote : un passeport (avec au moins une présence), un vote par catégorie, modifiable tant que le vote est ouvert.
export async function voter(formData: FormData) {
  const session = await lireSession();
  if (!session) redirect("/connexion?suite=/trophees");
  if (!profilComplet(session.user)) redirect("/completer-profil");
  const nomineId = String(formData.get("nomineId") ?? "");
  const n = await db.nomine.findUnique({ where: { id: nomineId }, select: { id: true, categorie: true, editionId: true, edition: { select: { statut: true, voteFin: true, annee: true } } } });
  if (!n || n.edition.statut !== "vote_ouvert") return;
  if (n.edition.voteFin && n.edition.voteFin.getTime() < Date.now()) return;
  if (!(await peutVoter(session.user.id, n.edition.annee))) return;
  await db.vote.upsert({
    where: { editionId_categorie_userId: { editionId: n.editionId, categorie: n.categorie, userId: session.user.id } },
    create: { editionId: n.editionId, categorie: n.categorie, nomineId: n.id, userId: session.user.id },
    update: { nomineId: n.id },
  });
  revalidatePath("/trophees");
}

// ─── Gestion par l'IFT ──────────────────────────────────────────────────────
export async function creerEdition(formData: FormData) {
  await exigerRole("admin_ift");
  const annee = z.coerce.number().int().min(2020).max(2100).safeParse(formData.get("annee"));
  if (!annee.success) return;
  const e = await db.editionTrophees.upsert({ where: { annee: annee.data }, create: { annee: annee.data }, update: {} });
  if (e.statut === "preparation") await calculerPreselection(e.id);
  revalidatePath("/admin/trophees");
}

const schemaEtape = z.object({ id: z.string().min(1), etape: z.enum(["recalculer", "ouvrir", "clore", "publier", "rouvrir"]), voteFin: z.string().optional() });

export async function avancerEdition(formData: FormData) {
  await exigerRole("admin_ift");
  const r = schemaEtape.safeParse(Object.fromEntries(formData));
  if (!r.success) return;
  const e = await db.editionTrophees.findUnique({ where: { id: r.data.id }, include: { _count: { select: { nomines: true } } } });
  if (!e) return;
  const { etape } = r.data;
  if (etape === "recalculer" && e.statut === "preparation") await calculerPreselection(e.id);
  if (etape === "ouvrir" && e.statut === "preparation" && e._count.nomines > 0) {
    const fin = r.data.voteFin && /^\d{4}-\d{2}-\d{2}$/.test(r.data.voteFin) ? new Date(`${r.data.voteFin}T23:59:59Z`) : null;
    // Une seule édition ouverte à la fois.
    await db.editionTrophees.updateMany({ where: { statut: "vote_ouvert", id: { not: e.id } }, data: { statut: "close" } });
    await db.editionTrophees.update({ where: { id: e.id }, data: { statut: "vote_ouvert", voteFin: fin } });
  }
  if (etape === "clore" && e.statut === "vote_ouvert") await db.editionTrophees.update({ where: { id: e.id }, data: { statut: "close" } });
  if (etape === "rouvrir" && e.statut === "close") await db.editionTrophees.update({ where: { id: e.id }, data: { statut: "vote_ouvert" } });
  if (etape === "publier" && e.statut === "close") await db.editionTrophees.update({ where: { id: e.id }, data: { statut: "publiee" } });
  revalidatePath("/admin/trophees");
  revalidatePath("/trophees");
}
