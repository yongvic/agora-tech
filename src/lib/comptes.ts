import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { desinscrire } from "@/lib/inscriptions";
import { REGEX_TELEPHONE } from "@/lib/validation";
import type { Role } from "@/generated/prisma/client";

// ─── Rôles (décision du 11/12) ──────────────────────────────────────────────
// « responsable » et « partenaire » découlent de liens réels (communauté gérée, profil partenaire validé) :
// l'admin ne peut pas les donner à vide, et retirer « responsable » retire aussi les liens.
export type ResultatCompte = { ok: true; message?: string } | { ok: false; message: string };

export async function changerRoleCompte(adminId: string, userId: string, role: Role): Promise<ResultatCompte> {
  if (userId === adminId) return { ok: false, message: "Un admin ne peut pas changer son propre rôle." };
  const u = await db.user.findUnique({
    where: { id: userId },
    select: { role: true, _count: { select: { responsabilites: true } }, partenaire: { select: { statut: true } } },
  });
  if (!u) return { ok: false, message: "Compte introuvable." };
  if (u.role === role) return { ok: true };
  if (role === "responsable" && u._count.responsabilites === 0) {
    return { ok: false, message: "Ce compte ne gère aucune communauté : rattachez-le d'abord depuis « Communautés »." };
  }
  if (role === "partenaire" && u.partenaire?.statut !== "valide") {
    return { ok: false, message: "Ce compte n'a pas de profil partenaire validé : validez-le depuis « Partenaires »." };
  }
  if (u.role === "admin_ift" && (await db.user.count({ where: { role: "admin_ift" } })) <= 1) {
    return { ok: false, message: "Il doit rester au moins un admin IFT." };
  }
  await db.$transaction([
    db.user.update({ where: { id: userId }, data: { role } }),
    // Plus responsable (ni admin) : le compte ne gère plus ses communautés et ne reçoit plus leurs emails.
    ...(u.role === "responsable" && role !== "admin_ift" ? [db.responsableCommunaute.deleteMany({ where: { userId } })] : []),
  ]);
  return { ok: true, message: u.role === "responsable" && role !== "admin_ift" ? "Rôle changé ; le compte ne gère plus ses communautés." : undefined };
}

// ─── Coordonnées (décision du 11/12) ────────────────────────────────────────
// Nom et téléphone modifiables depuis « Mon passeport » ; les attestations gardent le nom de leur émission.
export const schemaCoordonnees = z.object({
  nom: z.string().trim().min(2, "Indique ton nom complet.").max(100, "100 caractères maximum.").transform((v) => v.replace(/\s+/g, " ")),
  telephone: z.string().trim().regex(REGEX_TELEPHONE, "Numéro invalide (ex. +228 90 00 00 00)."),
});

export async function modifierCoordonnees(userId: string, d: z.infer<typeof schemaCoordonnees>) {
  await db.user.update({ where: { id: userId }, data: { name: d.nom, telephone: d.telephone } });
}

// ─── Suppression de compte (loi n° 2019-014, décision du 11/12) ──────────────
// Anonymisation : tout ce qui identifie la personne disparaît (nom, email, téléphone, connexions, QR,
// attestations, abonnement) ; ses présences et avis restent, sans nom, pour que les chiffres d'impact
// des communautés ne changent pas.
export const NOM_ANONYME = "Compte supprimé";

export async function anonymiserCompte(userId: string): Promise<ResultatCompte & { promus?: { userId: string; evenementId: string }[] }> {
  const u = await db.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!u) return { ok: false, message: "Compte introuvable." };
  if (u.role === "admin_ift" && (await db.user.count({ where: { role: "admin_ift" } })) <= 1) {
    return { ok: false, message: "Le dernier admin IFT ne peut pas être supprimé." };
  }
  // Places à venir libérées d'abord : la liste d'attente en profite (promotion normale).
  const aVenir = await db.inscription.findMany({
    where: { userId, statut: { in: ["inscrit", "en_attente"] }, evenement: { debut: { gt: new Date() } } },
    select: { evenementId: true },
  });
  const promus: { userId: string; evenementId: string }[] = [];
  for (const i of aVenir) {
    const r = await desinscrire(userId, i.evenementId);
    if (r.ok && r.promu) promus.push({ userId: r.promu, evenementId: i.evenementId });
  }
  await db.$transaction([
    db.session.deleteMany({ where: { userId } }),
    db.account.deleteMany({ where: { userId } }),
    db.attestation.deleteMany({ where: { userId } }),
    db.responsableCommunaute.deleteMany({ where: { userId } }),
    db.membreCommunaute.deleteMany({ where: { userId } }),
    db.suiviCommunaute.deleteMany({ where: { userId } }),
    // Conversation WhatsApp en cours : la clé est le numéro de téléphone, effacé lui aussi.
    db.conversationWhatsapp.deleteMany({ where: { userId } }),
    db.partenaire.updateMany({ where: { userId }, data: { statut: "refuse" } }),
    db.opportunite.updateMany({ where: { partenaire: { userId }, statut: "publiee" }, data: { statut: "retiree" } }),
    db.avis.updateMany({ where: { userId }, data: { commentaire: null, retourPrive: null } }),
    db.passeport.updateMany({ where: { userId }, data: { qrToken: randomBytes(18).toString("base64url") } }),
    db.user.update({
      where: { id: userId },
      data: {
        name: NOM_ANONYME,
        email: `supprime-${userId}@agora.invalid`,
        emailVerified: false,
        image: null,
        telephone: null,
        consentementLe: null,
        lettreInfo: false,
        role: "participant",
      },
    }),
  ]);
  return { ok: true, message: promus.length ? `${promus.length} place(s) libérée(s) pour la liste d'attente.` : undefined, promus };
}
