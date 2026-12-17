"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { depasse, MINUTE } from "@/lib/limite";
import { lireSession } from "@/lib/session";

// Suivre une communauté : un email à chaque nouvel événement publié. Rien d'autre (pas de lettre, pas de relance).
export async function basculerSuivi(formData: FormData) {
  const session = await lireSession();
  if (!session) return;
  const communauteId = String(formData.get("communauteId") ?? "");
  if (await depasse(`suivi:${session.user.id}`, 60, 60 * MINUTE)) return;
  const c = await db.communaute.findFirst({ where: { id: communauteId, statut: "validee" }, select: { id: true, slug: true } });
  if (!c) return;
  const cle = { userId_communauteId: { userId: session.user.id, communauteId: c.id } };
  const existe = await db.suiviCommunaute.findUnique({ where: cle, select: { userId: true } });
  if (existe) await db.suiviCommunaute.delete({ where: cle });
  else await db.suiviCommunaute.create({ data: { userId: session.user.id, communauteId: c.id } });
  revalidatePath(`/communautes/${c.slug}`);
  revalidatePath("/mon-espace");
}
