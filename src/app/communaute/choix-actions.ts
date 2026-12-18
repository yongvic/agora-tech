"use server";

import { cookies } from "next/headers";
import { COOKIE_COMMUNAUTE, communautesGerees } from "@/lib/communaute-active";
import { exigerRole } from "@/lib/session";

// Change la communauté affichée dans « Ma communauté ». La page courante se recharge d'elle-même
// (un cookie modifié dans une action serveur rafraîchit la page) ; sans JavaScript, le formulaire
// revient aussi sur la même page.
export async function choisirCommunaute(formData: FormData) {
  const { user } = await exigerRole("responsable", "admin_ift");
  const id = String(formData.get("communauteId") ?? "");
  if (!(await communautesGerees(user.id)).some((c) => c.id === id)) return;
  (await cookies()).set(COOKIE_COMMUNAUTE, id, { path: "/", maxAge: 365 * 86_400, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
}
