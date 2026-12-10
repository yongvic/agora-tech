import "server-only";
import { db } from "@/lib/db";

export type ResultatInscription = { ok: true; statut: "inscrit" | "en_attente" } | { ok: false; message: string };

// Inscription à un événement : une place si il en reste, sinon la liste d'attente (série 5).
// L'événement est verrouillé pendant l'opération : deux personnes ne peuvent pas prendre la dernière place.
export async function inscrire(userId: string, evenementId: string): Promise<ResultatInscription> {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT id FROM evenement WHERE id = ${evenementId} FOR UPDATE`;
    const ev = await tx.evenement.findUnique({
      where: { id: evenementId },
      select: { statut: true, fin: true, capacite: true, communaute: { select: { statut: true } } },
    });
    if (!ev || ev.statut !== "publie" || ev.communaute.statut !== "validee") return { ok: false, message: "Cet événement n'est pas ouvert aux inscriptions." };
    if (ev.fin.getTime() < Date.now()) return { ok: false, message: "Cet événement est terminé." };

    const existante = await tx.inscription.findUnique({ where: { evenementId_userId: { evenementId, userId } } });
    if (existante && existante.statut !== "annulee") return { ok: true, statut: existante.statut };

    const inscrits = await tx.inscription.count({ where: { evenementId, statut: "inscrit" } });
    const statut = inscrits < ev.capacite ? "inscrit" : "en_attente";
    // createdAt remis à maintenant : c'est l'ordre d'arrivée dans la liste d'attente.
    await tx.inscription.upsert({
      where: { evenementId_userId: { evenementId, userId } },
      create: { evenementId, userId, statut },
      update: { statut, createdAt: new Date() },
    });
    return { ok: true, statut };
  });
}

// Désinscription : si une place se libère, la première personne de la liste d'attente la récupère.
export async function desinscrire(userId: string, evenementId: string) {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT id FROM evenement WHERE id = ${evenementId} FOR UPDATE`;
    const ins = await tx.inscription.findUnique({ where: { evenementId_userId: { evenementId, userId } } });
    if (!ins || ins.statut === "annulee") return { promu: null };
    await tx.inscription.update({ where: { id: ins.id }, data: { statut: "annulee" } });
    if (ins.statut !== "inscrit") return { promu: null };
    const suivant = await tx.inscription.findFirst({
      where: { evenementId, statut: "en_attente" },
      orderBy: { createdAt: "asc" },
      select: { id: true, userId: true },
    });
    if (suivant) await tx.inscription.update({ where: { id: suivant.id }, data: { statut: "inscrit" } });
    return { promu: suivant?.userId ?? null };
  });
}

// Rang dans la liste d'attente (1 = prochain servi).
export async function rangAttente(evenementId: string, userId: string) {
  const ins = await db.inscription.findUnique({ where: { evenementId_userId: { evenementId, userId } }, select: { statut: true, createdAt: true } });
  if (ins?.statut !== "en_attente") return null;
  return (await db.inscription.count({ where: { evenementId, statut: "en_attente", createdAt: { lt: ins.createdAt } } })) + 1;
}
