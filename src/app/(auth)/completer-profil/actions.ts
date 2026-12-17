"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { ACCUEIL_PAR_ROLE, estRole } from "@/lib/roles";
import { lireSession } from "@/lib/session";
import { REGEX_TELEPHONE } from "@/lib/validation";
import { avecSuite, cheminSur } from "@/lib/retour-auth";

export type EtatProfilCompte = { erreurs?: Record<string, string>; valeurs?: Record<string, string> };

const schema = z.object({
  telephone: z.string().trim().regex(REGEX_TELEPHONE, "Numéro invalide (ex. +228 90 00 00 00)."),
  consentement: z.literal("on", { error: "Ton accord est nécessaire pour créer le passeport." }),
});

// Après une première connexion Google : téléphone et accord, obligatoires pour tout passeport (série 6).
export async function completerProfil(_e: EtatProfilCompte, formData: FormData): Promise<EtatProfilCompte> {
  const retour = cheminSur(formData.get("suite"));
  const session = await lireSession();
  if (!session) redirect(avecSuite("/connexion", retour));
  const r = schema.safeParse(Object.fromEntries(formData));
  if (!r.success) {
    const erreurs: Record<string, string> = {};
    for (const i of r.error.issues) erreurs[String(i.path[0])] ??= i.message;
    return { erreurs, valeurs: { telephone: String(formData.get("telephone") ?? "") } };
  }
  await db.user.update({
    where: { id: session.user.id },
    // La date de l'accord est celle du serveur.
    data: { telephone: r.data.telephone, consentementLe: new Date() },
  });
  const role = session.user.role;
  redirect(retour ?? (estRole(role) ? ACCUEIL_PAR_ROLE[role] : "/mon-espace"));
}
