import "server-only";
import { db } from "@/lib/db";
import { STATUTS_ORGANISATRICE } from "@/lib/evenements";
import type { Prisma } from "@/generated/prisma/client";

type Tx = Prisma.TransactionClient;
const JOUR = 86_400_000;
const debutDuJour = (ms: number) => Math.floor(ms / JOUR) * JOUR; // Lomé = UTC

// La demande de confirmation part 2 jours avant. Une place prise plus tard (inscription ou sortie de liste
// d'attente) est confirmée d'office : la personne vient de dire qu'elle viendra.
export const confirmeeDOffice = (debut: Date, maintenant = Date.now()) => debut.getTime() < debutDuJour(maintenant) + 3 * JOUR;

// Donne la place libérée à la première personne de la liste d'attente.
async function promouvoirSuivant(tx: Tx, evenementId: string, debut: Date) {
  const suivant = await tx.inscription.findFirst({
    where: { evenementId, statut: "en_attente" },
    orderBy: { createdAt: "asc" },
    select: { id: true, userId: true },
  });
  if (suivant) {
    await tx.inscription.update({ where: { id: suivant.id }, data: { statut: "inscrit", confirmeLe: confirmeeDOffice(debut) ? new Date() : null } });
  }
  return suivant?.userId ?? null;
}

export type ResultatInscription = { ok: true; statut: "inscrit" | "en_attente" } | { ok: false; message: string };

// Inscription à un événement : une place si il en reste, sinon la liste d'attente (série 5).
// L'événement est verrouillé pendant l'opération : deux personnes ne peuvent pas prendre la dernière place.
export async function inscrire(userId: string, evenementId: string): Promise<ResultatInscription> {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT id FROM evenement WHERE id = ${evenementId} FOR UPDATE`;
    const ev = await tx.evenement.findUnique({
      where: { id: evenementId },
      select: { statut: true, debut: true, fin: true, capacite: true, communaute: { select: { statut: true } } },
    });
    if (!ev || ev.statut !== "publie" || !STATUTS_ORGANISATRICE.includes(ev.communaute.statut)) return { ok: false, message: "Cet événement n'est pas ouvert aux inscriptions." };
    if (ev.fin.getTime() < Date.now()) return { ok: false, message: "Cet événement est terminé." };

    const existante = await tx.inscription.findUnique({ where: { evenementId_userId: { evenementId, userId } } });
    if (existante && existante.statut !== "annulee") return { ok: true, statut: existante.statut };

    const inscrits = await tx.inscription.count({ where: { evenementId, statut: "inscrit" } });
    const statut = inscrits < ev.capacite ? "inscrit" : "en_attente";
    // createdAt remis à maintenant : c'est l'ordre d'arrivée dans la liste d'attente.
    const confirmeLe = statut === "inscrit" && confirmeeDOffice(ev.debut) ? new Date() : null;
    await tx.inscription.upsert({
      where: { evenementId_userId: { evenementId, userId } },
      create: { evenementId, userId, statut, confirmeLe },
      update: { statut, createdAt: new Date(), confirmeLe, libereeLe: null },
    });
    return { ok: true, statut };
  });
}

// Désinscription : si une place se libère, la première personne de la liste d'attente la récupère.
// Impossible une fois l'événement commencé (une place « libérée » ne servirait plus à personne).
export type ResultatDesinscription = { ok: true; promu: string | null } | { ok: false; message: string };

export async function desinscrire(userId: string, evenementId: string): Promise<ResultatDesinscription> {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT id FROM evenement WHERE id = ${evenementId} FOR UPDATE`;
    const ev = await tx.evenement.findUnique({ where: { id: evenementId }, select: { debut: true } });
    if (!ev) return { ok: false as const, message: "Événement introuvable." };
    if (ev.debut.getTime() <= Date.now()) return { ok: false as const, message: "L'événement a commencé : l'inscription ne peut plus être annulée." };
    const ins = await tx.inscription.findUnique({ where: { evenementId_userId: { evenementId, userId } } });
    if (!ins || ins.statut === "annulee") return { ok: true as const, promu: null };
    await tx.inscription.update({ where: { id: ins.id }, data: { statut: "annulee" } });
    if (ins.statut !== "inscrit") return { ok: true as const, promu: null };
    return { ok: true as const, promu: await promouvoirSuivant(tx, evenementId, ev.debut) };
  });
}

// Rang dans la liste d'attente (1 = prochain servi).
export async function rangAttente(evenementId: string, userId: string) {
  const ins = await db.inscription.findUnique({ where: { evenementId_userId: { evenementId, userId } }, select: { statut: true, createdAt: true } });
  if (ins?.statut !== "en_attente") return null;
  return (await db.inscription.count({ where: { evenementId, statut: "en_attente", createdAt: { lt: ins.createdAt } } })) + 1;
}

// Confirmation de venue (lien reçu à J-2).
export async function confirmerVenue(inscriptionId: string) {
  const r = await db.inscription.updateMany({ where: { id: inscriptionId, statut: "inscrit", confirmeLe: null }, data: { confirmeLe: new Date() } });
  return r.count === 1;
}

// La veille : une place non confirmée est libérée et passe à la liste d'attente.
export async function libererPlace(inscriptionId: string) {
  return db.$transaction(async (tx) => {
    const ins = await tx.inscription.findUnique({ where: { id: inscriptionId }, select: { evenementId: true } });
    if (!ins) return { liberee: false, promu: null };
    await tx.$executeRaw`SELECT id FROM evenement WHERE id = ${ins.evenementId} FOR UPDATE`;
    const r = await tx.inscription.updateMany({
      where: { id: inscriptionId, statut: "inscrit", confirmeLe: null },
      data: { statut: "annulee", libereeLe: new Date() },
    });
    if (r.count === 0) return { liberee: false, promu: null };
    const ev = await tx.evenement.findUniqueOrThrow({ where: { id: ins.evenementId }, select: { debut: true } });
    return { liberee: true, promu: await promouvoirSuivant(tx, ins.evenementId, ev.debut) };
  });
}
