import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/db";

// ─── Badges de parcours (série 15) : calculés à partir des vraies données, jamais saisis ─────
export const BADGES = [
  { cle: "explorateur", nom: "Explorateur", description: "Premier événement", cible: 1, mesure: "presences" },
  { cle: "habitue", nom: "Habitué", description: "5 présences", cible: 5, mesure: "presences" },
  { cle: "pilier", nom: "Pilier", description: "15 présences", cible: 15, mesure: "presences" },
  { cle: "curieux", nom: "Curieux", description: "3 communautés différentes", cible: 3, mesure: "communautes" },
  { cle: "critique", nom: "Critique", description: "5 avis donnés", cible: 5, mesure: "avis" },
  { cle: "batisseur", nom: "Bâtisseur", description: "3 événements organisés", cible: 3, mesure: "organises" },
] as const;

export async function badgesDe(userId: string, maintenant: number) {
  const [presences, avis, organises] = await Promise.all([
    db.presence.findMany({ where: { userId }, select: { evenement: { select: { communauteId: true } } } }),
    db.avis.count({ where: { userId } }),
    db.evenement.count({ where: { statut: "publie", fin: { lt: new Date(maintenant) }, demande: { demandeurId: userId } } }),
  ]);
  const mesures = {
    presences: presences.length,
    communautes: new Set(presences.map((p) => p.evenement.communauteId)).size,
    avis,
    organises,
  };
  return BADGES.map((b) => ({ ...b, valeur: mesures[b.mesure], obtenu: mesures[b.mesure] >= b.cible }));
}

// ─── Fil d'activité de l'accueil (série 7) : ce qui vient de se passer, pour montrer que le portail vit ───
export type Activite = { quand: Date; texte: string; lien: string };

export async function filActivite(): Promise<Activite[]> {
  "use cache";
  cacheTag("evenements", "communautes", "opportunites", "trophees");
  cacheLife("minutes");
  const depuis = new Date(Date.now() - 45 * 86_400_000);
  const [comptesRendus, medias, communautes, opportunites, editions] = await Promise.all([
    db.compteRendu.findMany({
      where: { publie: true, publieLe: { gte: depuis }, evenement: { statut: "publie" } },
      orderBy: { publieLe: "desc" },
      take: 6,
      select: { publieLe: true, evenement: { select: { slug: true, titre: true, communaute: { select: { nom: true } } } } },
    }),
    db.media.groupBy({ by: ["evenementId"], where: { ajouteLe: { gte: depuis } }, _count: { _all: true }, _max: { ajouteLe: true } }),
    db.communaute.findMany({ where: { statut: "validee", traiteeLe: { gte: depuis } }, orderBy: { traiteeLe: "desc" }, take: 4, select: { slug: true, nom: true, traiteeLe: true } }),
    db.opportunite.findMany({ where: { statut: "publiee", createdAt: { gte: depuis } }, orderBy: { createdAt: "desc" }, take: 4, select: { slug: true, titre: true, createdAt: true } }),
    db.editionTrophees.findMany({ where: { statut: { in: ["vote_ouvert", "publiee"] }, updatedAt: { gte: depuis } }, select: { annee: true, statut: true, updatedAt: true } }),
  ]);
  const evMedias = await db.evenement.findMany({
    where: { id: { in: medias.map((m) => m.evenementId) }, statut: "publie" },
    select: { id: true, slug: true, titre: true },
  });
  const fil: Activite[] = [
    ...comptesRendus.map((c) => ({
      quand: c.publieLe!,
      texte: `${c.evenement.communaute.nom} a publié le compte rendu de « ${c.evenement.titre} »`,
      lien: `/evenements/${c.evenement.slug}`,
    })),
    ...medias.flatMap((m) => {
      const ev = evMedias.find((e) => e.id === m.evenementId);
      return ev ? [{ quand: m._max.ajouteLe!, texte: `${m._count._all} nouveau${m._count._all > 1 ? "x" : ""} média${m._count._all > 1 ? "s" : ""} pour « ${ev.titre} »`, lien: `/evenements/${ev.slug}` }] : [];
    }),
    ...communautes.map((c) => ({ quand: c.traiteeLe!, texte: `Nouvelle communauté : ${c.nom}`, lien: `/communautes/${c.slug}` })),
    ...opportunites.map((o) => ({ quand: o.createdAt, texte: `Nouvelle opportunité : ${o.titre}`, lien: `/opportunites/${o.slug}` })),
    ...editions.map((e) => ({
      quand: e.updatedAt,
      texte: e.statut === "vote_ouvert" ? `Le vote des Trophées ${e.annee} est ouvert` : `Les lauréats des Trophées ${e.annee} sont connus`,
      lien: "/trophees",
    })),
  ];
  return fil.sort((a, b) => b.quand.getTime() - a.quand.getTime()).slice(0, 8);
}

// Badge « Partenaire conventionné IFT » : une convention active en cours (son contenu reste privé).
export async function estConventionnee(communauteId: string, maintenant: number) {
  const n = await db.convention.count({ where: { communauteId, statut: "active", dateEffet: { lte: new Date(maintenant) }, dateEcheance: { gte: new Date(maintenant - 86_400_000) } } });
  return n > 0;
}
