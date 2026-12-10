"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { droitAvis } from "@/lib/apres";
import { tagEvenement, TAG_EVENEMENTS } from "@/lib/evenements";
import { lireSession } from "@/lib/session";

export type EtatAvis = { message?: string };

const note = z.coerce.number().int().min(1).max(5);
const noteFacultative = z
  .string()
  .optional()
  .transform((v) => (v ? Number(v) : null))
  .pipe(z.number().int().min(1).max(5).nullable());

const schemaAvis = z.object({
  evenementId: z.string().min(1),
  note: note.refine(Boolean, "Donne une note globale."),
  noteContenu: noteFacultative,
  noteOrganisation: noteFacultative,
  noteIntervenants: noteFacultative,
  noteLieu: noteFacultative,
  commentaire: z.string().trim().max(1000, "1 000 caractères maximum.").optional().transform((v) => v || null),
  recommande: z.enum(["oui", "non"]).optional().transform((v) => (v ? v === "oui" : null)),
  retourPrive: z.string().trim().max(1000, "1 000 caractères maximum.").optional().transform((v) => v || null),
});

// Avis vérifié (série 5) : réservé aux personnes présentes, modifiable pendant 30 jours après l'événement.
export async function donnerAvis(_e: EtatAvis, formData: FormData): Promise<EtatAvis> {
  const session = await lireSession();
  if (!session) return { message: "Connecte-toi pour donner ton avis." };
  const r = schemaAvis.safeParse(Object.fromEntries(formData));
  if (!r.success) return { message: r.error.issues[0]?.message ?? "Note manquante." };
  const { evenementId, ...donnees } = r.data;
  if (!(await droitAvis(session.user.id, evenementId))) {
    return { message: "Seules les personnes présentes peuvent donner leur avis, pendant 30 jours après l'événement." };
  }
  const ev = await db.evenement.findUnique({ where: { id: evenementId }, select: { slug: true } });
  await db.avis.upsert({
    where: { evenementId_userId: { evenementId, userId: session.user.id } },
    create: { evenementId, userId: session.user.id, ...donnees },
    update: donnees,
  });
  updateTag(TAG_EVENEMENTS);
  if (ev) updateTag(tagEvenement(ev.slug));
  redirect(`/evenements/${ev?.slug ?? ""}?avis=merci`);
}
