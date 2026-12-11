"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { notifierPromotion } from "@/lib/canaux/notifications";
import { anonymiserCompte, modifierCoordonnees, schemaCoordonnees } from "@/lib/comptes";
import { TAG_EVENEMENTS } from "@/lib/evenements";
import { z } from "zod";
import { db } from "@/lib/db";
import { assurerPasseport, GENRES, renouvelerJeton, STATUTS, TRANCHES_AGE } from "@/lib/passeports";
import { lireSession } from "@/lib/session";

export type EtatProfil = { ok?: boolean; message?: string };

const cles = <T extends object>(o: T) => Object.keys(o) as [string, ...string[]];

const schemaProfil = z.object({
  genre: z.enum(cles(GENRES), { error: "Choisis une réponse." }),
  trancheAge: z.enum(cles(TRANCHES_AGE), { error: "Choisis ta tranche d'âge." }),
  statut: z.enum(cles(STATUTS), { error: "Choisis ta situation." }),
});

// Profil du passeport (série 6) : sert uniquement aux chiffres d'impact, jamais publié.
export async function enregistrerProfil(_e: EtatProfil, formData: FormData): Promise<EtatProfil> {
  const session = await lireSession();
  if (!session) return { message: "Session expirée : reconnecte-toi." };
  const r = schemaProfil.safeParse(Object.fromEntries(formData));
  if (!r.success) return { message: r.error.issues[0]?.message };
  await assurerPasseport(session.user.id);
  await db.passeport.update({ where: { userId: session.user.id }, data: r.data });
  revalidatePath("/mon-espace/passeport");
  return { ok: true };
}

// Abonnement à la lettre d'info hebdomadaire (accord explicite, retirable à tout moment).
export async function changerLettre(formData: FormData) {
  const session = await lireSession();
  if (!session) return;
  await db.user.update({ where: { id: session.user.id }, data: { lettreInfo: formData.get("lettre") === "oui" } });
  revalidatePath("/mon-espace/passeport");
}

export async function nouveauQr() {
  const session = await lireSession();
  if (!session) return;
  await assurerPasseport(session.user.id);
  await renouvelerJeton(session.user.id);
  revalidatePath("/mon-espace/passeport");
}

// Nom et téléphone (les attestations déjà délivrées gardent le nom de leur émission).
export type EtatCoordonnees = { ok?: boolean; message?: string; erreurs?: Record<string, string> };
export async function modifierMesCoordonnees(_e: EtatCoordonnees, formData: FormData): Promise<EtatCoordonnees> {
  const session = await lireSession();
  if (!session) return { message: "Session expirée : reconnecte-toi." };
  const r = schemaCoordonnees.safeParse(Object.fromEntries(formData));
  if (!r.success) {
    const erreurs: Record<string, string> = {};
    for (const i of r.error.issues) erreurs[String(i.path[0])] ??= i.message;
    return { erreurs };
  }
  await modifierCoordonnees(session.user.id, r.data);
  revalidatePath("/mon-espace/passeport");
  return { ok: true, message: "Coordonnées enregistrées." };
}

// Suppression de son propre compte : il faut retaper « SUPPRIMER » (action définitive).
export async function supprimerMonCompte(_e: EtatCoordonnees, formData: FormData): Promise<EtatCoordonnees> {
  const session = await lireSession();
  if (!session) return { message: "Session expirée : reconnecte-toi." };
  if (String(formData.get("confirmation") ?? "").trim().toUpperCase() !== "SUPPRIMER") return { erreurs: { confirmation: "Tape SUPPRIMER pour confirmer." } };
  const r = await anonymiserCompte(session.user.id);
  if (!r.ok) return { message: r.message };
  for (const p of r.promus ?? []) await notifierPromotion(p.userId, p.evenementId);
  updateTag(TAG_EVENEMENTS);
  redirect("/?compte=supprime");
}
