"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { estRole } from "@/lib/roles";
import { exigerRole } from "@/lib/session";

// Changer le rôle d'un compte : réservé à l'admin IFT, vérifié ici même si le bouton n'est visible que pour lui.
export async function changerRole(formData: FormData) {
  const { user: admin } = await exigerRole("admin_ift");
  const userId = formData.get("userId");
  const role = formData.get("role");
  if (typeof userId !== "string" || !estRole(role)) {
    throw new Error("Données invalides.");
  }
  if (userId === admin.id) {
    throw new Error("Un admin ne peut pas changer son propre rôle.");
  }
  // updateMany ne plante pas si le compte a été supprimé entre-temps.
  await db.user.updateMany({ where: { id: userId }, data: { role } });
  revalidatePath("/admin");
}
