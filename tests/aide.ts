import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import type { Role } from "@/generated/prisma/client";

const H = 3600_000;
const id = () => randomBytes(8).toString("hex");

// Vide toutes les tables (sauf l'historique des migrations) entre deux tests.
export async function viderBase() {
  const tables = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length === 0) return;
  await db.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`);
}

export async function creerUser(donnees: { nom?: string; email?: string; role?: Role; emailVerified?: boolean } = {}) {
  return db.user.create({
    data: {
      id: id(),
      name: donnees.nom ?? "Kossi Amegah",
      email: donnees.email ?? `${id()}@exemple.org`,
      emailVerified: donnees.emailVerified ?? false,
      role: donnees.role ?? "participant",
      telephone: "+228 90 00 00 00",
      consentementLe: new Date(),
    },
  });
}

export async function creerCommunaute(responsableId?: string, statut: "validee" | "suspendue" | "candidature" = "validee") {
  return db.communaute.create({
    data: {
      slug: `communaute-${id()}`,
      nom: `Communauté ${id()}`,
      description: "Une communauté de test pour les tests automatiques du portail.",
      themes: ["Web"],
      statut,
      contactNom: "Contact",
      contactEmail: `${id()}@exemple.org`,
      contactTelephone: "+228 90 00 00 00",
      ...(responsableId ? { responsables: { create: { userId: responsableId, principal: true } } } : {}),
    },
  });
}

export async function creerSalle(capacite = 50) {
  return db.salle.create({ data: { nom: `Salle ${id()}`, capacite } });
}

// Demande de salle en attente, `dansHeures` heures après maintenant, durée 2 h.
export async function creerDemande(o: { communauteId: string; salleId: string; demandeurId: string; dansHeures?: number; capacite?: number }) {
  const debut = new Date(Date.now() + (o.dansHeures ?? 72) * H);
  return db.demandeSalle.create({
    data: {
      communauteId: o.communauteId,
      salleId: o.salleId,
      demandeurId: o.demandeurId,
      debut,
      fin: new Date(debut.getTime() + 2 * H),
      titre: "Atelier de test",
      description: "Un atelier de test assez long pour passer la validation du formulaire.",
      format: "Atelier",
      themes: ["Web"],
      capacite: o.capacite ?? 30,
    },
  });
}

// Tout ce qu'il faut pour un événement publié par la voie normale (demande validée).
export async function scenarioEvenement(o: { dansHeures?: number; capacite?: number } = {}) {
  const { validerEtPublier } = await import("@/lib/demandes");
  const responsable = await creerUser({ role: "responsable" });
  const admin = await creerUser({ role: "admin_ift" });
  const communaute = await creerCommunaute(responsable.id);
  const salle = await creerSalle();
  const demande = await creerDemande({ communauteId: communaute.id, salleId: salle.id, demandeurId: responsable.id, dansHeures: o.dansHeures, capacite: o.capacite });
  const r = await validerEtPublier(demande.id, admin.id, { statutsAttendus: ["en_attente"] });
  if (!r.ok) throw new Error(`Scénario impossible : ${r.message}`);
  const evenement = await db.evenement.findUniqueOrThrow({ where: { slug: r.slug } });
  return { responsable, admin, communaute, salle, demande, evenement };
}

// Décale un événement (et sa demande) dans le temps, pour simuler un événement commencé ou passé.
export async function deplacerEvenement(evenementId: string, debutDansHeures: number) {
  const debut = new Date(Date.now() + debutDansHeures * H);
  const fin = new Date(debut.getTime() + 2 * H);
  const ev = await db.evenement.update({ where: { id: evenementId }, data: { debut, fin } });
  if (ev.demandeId) await db.demandeSalle.update({ where: { id: ev.demandeId }, data: { debut, fin } });
}
