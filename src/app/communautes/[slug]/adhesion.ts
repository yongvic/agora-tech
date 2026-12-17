"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { lireSession } from "@/lib/session";

export async function adherer(formData: FormData) {
  const slug = String(formData.get("slug") ?? "");
  const session = await lireSession();
  if (!session) redirect(`/inscription?suite=${encodeURIComponent(`/communautes/${slug}`)}`);
  const c = await db.communaute.findFirst({ where: { slug, statut: "validee" }, select: { id: true, slug: true, modeAdhesion: true } });
  if (!c) return;
  const statut = c.modeAdhesion === "libre" ? "membre" : "en_attente";
  await db.membreCommunaute.upsert({
    where: { userId_communauteId: { userId: session.user.id, communauteId: c.id } },
    create: { userId: session.user.id, communauteId: c.id, statut, rejointLe: statut === "membre" ? new Date() : null },
    update: { statut, demandeLe: new Date(), rejointLe: statut === "membre" ? new Date() : null },
  });
  revalidatePath(`/communautes/${c.slug}`);
  revalidatePath("/mon-espace");
}

export async function quitterCommunaute(formData: FormData) {
  const session = await lireSession();
  if (!session) return;
  const communauteId = String(formData.get("communauteId") ?? "");
  const m = await db.membreCommunaute.findUnique({ where: { userId_communauteId: { userId: session.user.id, communauteId } }, select: { communaute: { select: { slug: true } } } });
  if (!m) return;
  await db.membreCommunaute.delete({ where: { userId_communauteId: { userId: session.user.id, communauteId } } });
  revalidatePath(`/communautes/${m.communaute.slug}`);
  revalidatePath("/mon-espace");
}
