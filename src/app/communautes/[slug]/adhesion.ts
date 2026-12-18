"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { lireSession, profilComplet } from "@/lib/session";
import { deposerAdhesion } from "@/lib/adhesions";
import { avecSuite } from "@/lib/retour-auth";

export async function adherer(formData: FormData) {
  const slug = formData.get("slug");
  if (typeof slug !== "string" || !/^[a-z0-9-]{1,100}$/.test(slug)) return;
  const page = `/communautes/${slug}`;
  const session = await lireSession();
  if (!session) redirect(avecSuite("/inscription", `${page}#adhesion`));
  if (!profilComplet(session.user)) redirect(avecSuite("/completer-profil", `${page}#adhesion`));
  const resultat = await deposerAdhesion(session.user.id, slug, formData);
  revalidatePath(page);
  revalidatePath("/communautes");
  revalidatePath("/communaute", "layout");
  revalidatePath("/mon-espace");
  redirect(`${page}${resultat === "enregistree" ? "" : `?adhesion=${resultat}`}#adhesion`);
}

export async function quitterCommunaute(formData: FormData) {
  const session = await lireSession();
  if (!session) return;
  const communauteId = String(formData.get("communauteId") ?? "");
  const m = await db.membreCommunaute.findUnique({ where: { userId_communauteId: { userId: session.user.id, communauteId } }, select: { communaute: { select: { slug: true } } } });
  if (!m) return;
  // Une adhésion refusée reste enregistrée : la supprimer permettrait de redemander sans fin.
  await db.membreCommunaute.deleteMany({ where: { userId: session.user.id, communauteId, statut: { in: ["membre", "en_attente"] } } });
  revalidatePath(`/communautes/${m.communaute.slug}`);
  revalidatePath("/communautes");
  revalidatePath("/communaute", "layout");
  revalidatePath("/mon-espace");
}
