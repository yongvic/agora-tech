import "server-only";
import { db } from "@/lib/db";

// Rattache un compte à une communauté validée comme responsable principal, et lui donne le rôle
// « responsable » s'il était participant ou partenaire (un partenaire validé garde l'accès à son espace
// partenaire avec ce rôle ; un admin garde le sien).
export async function rattacherResponsable(communauteId: string, userId: string) {
  await db.$transaction([
    db.responsableCommunaute.upsert({
      where: { communauteId_userId: { communauteId, userId } },
      create: { communauteId, userId, principal: true },
      update: {},
    }),
    db.user.updateMany({ where: { id: userId, role: { in: ["participant", "partenaire"] } }, data: { role: "responsable" } }),
  ]);
}

// Sécurité : un email non vérifié ne prouve pas l'identité (n'importe qui peut créer un compte avec
// l'email d'un autre). Le rattachement automatique n'a donc lieu que pour un email vérifié ;
// sinon l'admin IFT confirme le rattachement à la main (page Communautés).

// À la validation : rattache le compte du contact s'il existe et que son email est vérifié.
export async function rattacherContactExistant(communauteId: string, contactEmail: string) {
  const user = await db.user.findUnique({
    where: { email: contactEmail.toLowerCase() },
    select: { id: true, emailVerified: true },
  });
  if (user?.emailVerified) await rattacherResponsable(communauteId, user.id);
  return Boolean(user?.emailVerified);
}

// L'email est prouvé (lien de mot de passe reçu) : le compte devient vérifié et récupère ses communautés.
export async function emailVerifie(userId: string, email: string) {
  await db.user.updateMany({ where: { id: userId, emailVerified: false }, data: { emailVerified: true } });
  return rattacherCommunautesEnAttente(userId, email, true);
}

// À la création d'un compte (email vérifié uniquement) : rattache les communautés validées dont il est le contact.
export async function rattacherCommunautesEnAttente(userId: string, email: string, emailVerifie: boolean) {
  if (!emailVerifie) return 0;
  const communautes = await db.communaute.findMany({
    where: { contactEmail: email.toLowerCase(), statut: "validee", responsables: { none: {} } },
    select: { id: true },
  });
  for (const c of communautes) await rattacherResponsable(c.id, userId);
  return communautes.length;
}
