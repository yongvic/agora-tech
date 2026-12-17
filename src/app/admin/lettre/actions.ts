"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { avecIntroIA, envoyerLettre } from "@/lib/canaux/lettre";
import { db } from "@/lib/db";
import { exigerRole } from "@/lib/session";

export type EtatLettre = { ok?: boolean; message?: string };

const schema = z.object({
  id: z.string().min(1),
  sujet: z.string().trim().min(5, "L'objet fait au moins 5 caractères.").max(150, "L'objet fait 150 caractères au plus."),
  contenu: z.string().trim().min(20, "Le texte fait au moins 20 caractères.").max(20000, "Le texte fait 20 000 caractères au plus."),
});

// Un seul point d'entrée pour les trois boutons du brouillon : enregistrer, réécrire l'accroche, envoyer.
export async function traiterLettre(_e: EtatLettre, formData: FormData): Promise<EtatLettre> {
  const { user } = await exigerRole("admin_ift");
  const r = schema.safeParse(Object.fromEntries(formData));
  if (!r.success) return { message: r.error.issues[0]?.message ?? "Vérifie l'objet et le texte." };
  // Une lettre déjà envoyée ne change plus.
  const maj = await db.lettreInfo.updateMany({ where: { id: r.data.id, statut: { not: "envoyee" } }, data: { sujet: r.data.sujet, contenu: r.data.contenu } });
  if (maj.count === 0) {
    revalidatePath("/admin/lettre");
    return { message: "Cette lettre a déjà été envoyée." };
  }
  const intention = formData.get("intention");
  if (intention === "ia") {
    // L'IA part du texte affiché (enregistré juste au-dessus), pas de l'ancien brouillon.
    const contenu = await avecIntroIA(r.data.contenu);
    if (!contenu) return { message: "L'IA n'a pas répondu : le texte est enregistré tel quel." };
    await db.lettreInfo.update({ where: { id: r.data.id }, data: { contenu } });
    revalidatePath("/admin/lettre");
    return { ok: true, message: "Accroche réécrite. Relis-la avant l'envoi." };
  }
  if (intention === "envoyer") {
    const n = await envoyerLettre(r.data.id, user.id);
    revalidatePath("/admin/lettre");
    // Le brouillon disparaît de la page une fois envoyé : la confirmation passe par l'adresse.
    redirect(`/admin/lettre?envoyee=${n}`);
  }
  revalidatePath("/admin/lettre");
  return { ok: true, message: "Brouillon enregistré." };
}
