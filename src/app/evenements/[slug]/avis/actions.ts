"use server";

import { redirect } from "next/navigation";
import { revalidateTag, updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { droitAvis } from "@/lib/apres";
import { tagEvenement, TAG_EVENEMENTS } from "@/lib/evenements";
import { lireSession } from "@/lib/session";
import { after } from "next/server";
import { mettreAJourResume, verdictCommentaire } from "@/lib/avis-ia";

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
  const cle = { evenementId_userId: { evenementId, userId: session.user.id } };
  const avant = await db.avis.findUnique({ where: cle, select: { commentaire: true, masque: true, signaleIA: true } });
  // Modération par l'IA, seulement si le commentaire public a changé. Un avis masqué par l'IFT le reste.
  let moderation: { masque?: boolean; signaleIA?: boolean; motifIA?: string | null } = {};
  if (donnees.commentaire !== (avant?.commentaire ?? null)) {
    const verdict = await verdictCommentaire(donnees.commentaire);
    if (verdict.etat === "signale") moderation = { masque: true, signaleIA: true, motifIA: verdict.motif };
    // Seul un « acceptable » explicite lève un signalement ; sans réponse de l'IA, l'avis reste masqué.
    else if (verdict.etat === "acceptable" && avant?.signaleIA) moderation = { masque: false, signaleIA: false, motifIA: null };
  }
  await db.avis.upsert({ where: cle, create: { evenementId, userId: session.user.id, ...donnees, ...moderation }, update: { ...donnees, ...moderation } });
  updateTag(TAG_EVENEMENTS);
  if (ev) updateTag(tagEvenement(ev.slug));
  after(async () => {
    try {
      if (await mettreAJourResume(evenementId)) {
        revalidateTag(TAG_EVENEMENTS, { expire: 0 });
        if (ev) revalidateTag(tagEvenement(ev.slug), { expire: 0 });
      }
    } catch (e) {
      console.error("Résumé des avis :", e);
    }
  });
  redirect(`/evenements/${ev?.slug ?? ""}?avis=${moderation.signaleIA ? "examen" : "merci"}`);
}
