"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { tagEvenement, TAG_EVENEMENTS } from "@/lib/evenements";
import { desinscrire, inscrire } from "@/lib/inscriptions";
import { lireSession, profilComplet } from "@/lib/session";
import { notifierInscription, notifierPromotion } from "@/lib/canaux/notifications";

export type EtatInscription = { message?: string };

const schema = z.object({ evenementId: z.string().min(1) });

async function contexte(formData: FormData) {
  const { evenementId } = schema.parse(Object.fromEntries(formData));
  const ev = await db.evenement.findUnique({ where: { id: evenementId }, select: { id: true, slug: true } });
  if (!ev) throw new Error("Événement introuvable.");
  const session = await lireSession();
  if (!session) redirect(`/connexion?suite=/evenements/${ev.slug}`);
  if (!profilComplet(session.user)) redirect("/completer-profil");
  return { ev, userId: session.user.id };
}

function rafraichir(slug: string) {
  updateTag(TAG_EVENEMENTS);
  updateTag(tagEvenement(slug));
}

export async function sInscrire(_e: EtatInscription, formData: FormData): Promise<EtatInscription> {
  const { ev, userId } = await contexte(formData);
  const r = await inscrire(userId, ev.id);
  if (!r.ok) return { message: r.message };
  await notifierInscription(userId, ev.id, r.statut);
  rafraichir(ev.slug);
  return {};
}

export async function seDesinscrire(_e: EtatInscription, formData: FormData): Promise<EtatInscription> {
  const { ev, userId } = await contexte(formData);
  const r = await desinscrire(userId, ev.id);
  if (!r.ok) return { message: r.message };
  if (r.promu) await notifierPromotion(r.promu, ev.id);
  rafraichir(ev.slug);
  return {};
}
