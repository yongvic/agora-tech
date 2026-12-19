"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { notifierPromotion } from "@/lib/canaux/notifications";
import { anonymiserCompte, changerRoleCompte } from "@/lib/comptes";
import { TAG_EVENEMENTS } from "@/lib/evenements";
import { estRole } from "@/lib/roles";
import { exigerRole } from "@/lib/session";

// Le résultat s'affiche sur la page des comptes (paramètre « message »), d'où partent ces deux actions.
const retour = (message: string) => redirect(`/admin/comptes?message=${encodeURIComponent(message)}`);

// Changer le rôle d'un compte : réservé à l'admin IFT, vérifié ici même si le bouton n'est visible que pour lui.
export async function changerRole(formData: FormData) {
  const { user: admin } = await exigerRole("admin_ift");
  const userId = formData.get("userId");
  const role = formData.get("role");
  if (typeof userId !== "string" || !estRole(role)) retour("Données invalides.");
  const r = await changerRoleCompte(admin.id, String(userId), role as Parameters<typeof changerRoleCompte>[2]);
  revalidatePath("/admin");
  revalidatePath("/admin/comptes");
  retour(r.ok ? (r.message ?? "Rôle enregistré.") : r.message);
}

// Demande de suppression reçue par l'IFT (loi n° 2019-014) : anonymisation du compte.
export async function supprimerCompte(formData: FormData) {
  const { user: admin } = await exigerRole("admin_ift");
  const userId = String(formData.get("userId") ?? "");
  if (!userId || userId === admin.id) retour("Pour supprimer votre propre compte, passez par « Mon passeport ».");
  const r = await anonymiserCompte(userId);
  if (r.ok) {
    for (const p of r.promus ?? []) await notifierPromotion(p.userId, p.evenementId);
    updateTag(TAG_EVENEMENTS);
  }
  revalidatePath("/admin");
  revalidatePath("/admin/comptes");
  retour(r.ok ? `Compte supprimé (anonymisé).${r.message ? ` ${r.message}` : ""}` : r.message);
}
