"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { exigerRole } from "@/lib/session";
import type { StatutAdhesion } from "@/generated/prisma/client";

async function autorise(communauteId: string, userId: string, role: string) {
  return db.communaute.findFirst({ where: { id: communauteId, ...(role === "admin_ift" ? {} : { responsables: { some: { userId } } }) }, select: { slug: true } });
}

export async function reglerAdhesion(formData: FormData) {
  const { user, role } = await exigerRole("responsable", "admin_ift");
  const id = String(formData.get("communauteId") ?? "");
  const mode = String(formData.get("mode") ?? "libre");
  if (mode !== "libre" && mode !== "validation") return;
  if (!(await autorise(id, user.id, role))) return;
  await db.communaute.update({ where: { id }, data: { modeAdhesion: mode } });
  revalidatePath("/communaute");
}

export async function deciderMembre(formData: FormData) {
  const { user, role } = await exigerRole("responsable", "admin_ift");
  const id = String(formData.get("communauteId") ?? "");
  const membre = String(formData.get("userId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const c = await autorise(id, user.id, role);
  if (!c || !["membre", "refusee", "retirer"].includes(decision)) return;
  if (decision === "retirer") await db.membreCommunaute.deleteMany({ where: { communauteId: id, userId: membre } });
  else await db.membreCommunaute.updateMany({ where: { communauteId: id, userId: membre }, data: { statut: decision as StatutAdhesion, rejointLe: decision === "membre" ? new Date() : null } });
  revalidatePath("/communaute");
  revalidatePath("/mon-espace");
}
