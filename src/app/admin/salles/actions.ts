"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { exigerRole } from "@/lib/session";
import { synchroniserApres } from "@/lib/notion/sync";

export type EtatSalle = { ok?: boolean; message?: string };

const schemaSalle = z.object({
  id: z.string().optional(),
  nom: z.string().trim().min(2, "Nom trop court.").max(60),
  capacite: z.coerce.number().int().min(1, "Capacité invalide.").max(5000),
  equipements: z.string().trim().max(300).optional(),
  description: z.string().trim().max(500).optional(),
});

// Création ou modification d'une salle du catalogue (admin IFT uniquement).
export async function enregistrerSalle(_etat: EtatSalle, formData: FormData): Promise<EtatSalle> {
  await exigerRole("admin_ift");
  const r = schemaSalle.safeParse(Object.fromEntries(formData));
  if (!r.success) return { message: r.error.issues[0]?.message ?? "Données invalides." };
  const { id, nom, capacite, equipements, description } = r.data;
  const data = {
    nom,
    capacite,
    equipements: (equipements ?? "").split(",").map((e) => e.trim()).filter(Boolean),
    description: description || null,
  };
  const doublon = await db.salle.findFirst({ where: { nom: { equals: nom, mode: "insensitive" }, ...(id ? { id: { not: id } } : {}) } });
  if (doublon) return { message: "Une salle porte déjà ce nom." };
  if (id) await db.salle.update({ where: { id }, data });
  else await db.salle.create({ data });
  synchroniserApres();
  revalidatePath("/admin/salles");
  updateTag("salles");
  return { ok: true };
}

export async function basculerSalle(formData: FormData) {
  await exigerRole("admin_ift");
  const id = String(formData.get("id") ?? "");
  const salle = await db.salle.findUnique({ where: { id }, select: { active: true } });
  if (!salle) return;
  await db.salle.update({ where: { id }, data: { active: !salle.active } });
  synchroniserApres();
  revalidatePath("/admin/salles");
  updateTag("salles");
}
