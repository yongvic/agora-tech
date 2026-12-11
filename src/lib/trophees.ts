import "server-only";
import { db } from "@/lib/db";
import { PRESENCE_VERIFIEE } from "@/lib/presences";
import { noteBayesienne } from "@/lib/impact";

// Trophées Tech de l'IFT (séries 1, 3, 15) : présélection calculée sur les données de l'année,
// puis vote des détenteurs d'un passeport (un vote par passeport et par catégorie).
export const TAG_TROPHEES = "trophees";

export const CATEGORIES = {
  evenement: { nom: "Événement de l'année", description: "Le rendez-vous le mieux noté et le plus suivi." },
  communaute: { nom: "Communauté de l'année", description: "Qualité, public et régularité sur toute l'année." },
  revelation: { nom: "Révélation", description: "Une communauté arrivée cette année qui a déjà marqué." },
  impact: { nom: "Prix de l'impact", description: "Le plus de personnes touchées, et qui reviennent." },
} as const;
export type Categorie = keyof typeof CATEGORIES;
export const ORDRE_CATEGORIES = Object.keys(CATEGORIES) as Categorie[];

const NOMINES_PAR_CATEGORIE = 5;

type Candidat = { cibleType: "evenement" | "communaute"; cibleId: string; libelle: string; detail: string; score: number };
const fmt = (n: number) => n.toFixed(1).replace(".", ",");
const nb = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;

// Calcule la présélection de l'année (remplace la précédente, tant que le vote n'est pas ouvert).
export async function calculerPreselection(editionId: string) {
  const edition = await db.editionTrophees.findUniqueOrThrow({ where: { id: editionId } });
  if (edition.statut !== "preparation") throw new Error("La présélection ne change plus une fois le vote ouvert.");
  const debut = new Date(Date.UTC(edition.annee, 0, 1));
  const fin = new Date(Date.UTC(edition.annee + 1, 0, 1));
  const evenements = await db.evenement.findMany({
    where: { statut: "publie", debut: { gte: debut, lt: fin }, fin: { lt: new Date() }, communaute: { statut: "validee" } },
    select: {
      id: true,
      titre: true,
      debut: true,
      communaute: { select: { id: true, nom: true, traiteeLe: true } },
      // Présences vérifiées seulement : la présélection ne doit pas récompenser des passeports express non confirmés.
      presences: { where: PRESENCE_VERIFIEE, select: { userId: true } },
      avis: { where: { masque: false }, select: { note: true } },
    },
  });
  const tousAvis = evenements.flatMap((e) => e.avis.map((a) => a.note));
  const moyenne = tousAvis.length ? tousAvis.reduce((s, n) => s + n, 0) / tousAvis.length : 3.5;
  const maxPresents = Math.max(1, ...evenements.map((e) => e.presences.length));

  // Événement : note pondérée (60 %) et nombre de présents (40 %).
  const candEvenements: Candidat[] = evenements
    .filter((e) => e.presences.length > 0)
    .map((e) => {
      const note = noteBayesienne(e.avis.reduce((s, a) => s + a.note, 0), e.avis.length, moyenne) ?? moyenne;
      return {
        cibleType: "evenement",
        cibleId: e.id,
        libelle: `${e.titre} · ${e.communaute.nom}`,
        detail: `${nb(e.presences.length, "présent", "présents")} · note ${fmt(note)} (${e.avis.length} avis)`,
        score: 0.6 * (note / 5) + 0.4 * (e.presences.length / maxPresents),
      };
    });

  // Communautés : agrégats sur l'année.
  type Agregat = { nom: string; traiteeLe: Date | null; evenements: number; mois: Set<number>; presences: Map<string, number>; notes: number[] };
  const parCommunaute = new Map<string, Agregat>();
  for (const e of evenements) {
    const c: Agregat = parCommunaute.get(e.communaute.id) ?? { nom: e.communaute.nom, traiteeLe: e.communaute.traiteeLe, evenements: 0, mois: new Set(), presences: new Map(), notes: [] };
    c.evenements++;
    c.mois.add(e.debut.getUTCMonth());
    for (const p of e.presences) c.presences.set(p.userId, (c.presences.get(p.userId) ?? 0) + 1);
    c.notes.push(...e.avis.map((a) => a.note));
    parCommunaute.set(e.communaute.id, c);
  }
  const maxUniques = Math.max(1, ...[...parCommunaute.values()].map((c) => c.presences.size));
  const communautes = [...parCommunaute.entries()].map(([id, c]) => {
    const note = noteBayesienne(c.notes.reduce((s, n) => s + n, 0), c.notes.length, moyenne) ?? moyenne;
    const fideles = [...c.presences.values()].filter((n) => n >= 2).length;
    return {
      id,
      c,
      note,
      fideles,
      scoreGeneral: 0.4 * (note / 5) + 0.3 * (c.presences.size / maxUniques) + 0.3 * (c.mois.size / 12),
      detail: `${nb(c.evenements, "événement", "événements")} · ${nb(c.presences.size, "participant", "participants")} · note ${fmt(note)}`,
    };
  });
  const candCommunautes: Candidat[] = communautes
    .filter((x) => x.c.evenements >= 2)
    .map((x) => ({ cibleType: "communaute", cibleId: x.id, libelle: x.c.nom, detail: x.detail, score: x.scoreGeneral }));
  // Révélation : communauté validée pendant l'année.
  const candRevelation: Candidat[] = communautes
    .filter((x) => x.c.traiteeLe && x.c.traiteeLe >= debut && x.c.traiteeLe < fin)
    .map((x) => ({ cibleType: "communaute", cibleId: x.id, libelle: x.c.nom, detail: x.detail, score: x.scoreGeneral }));
  // Impact : personnes touchées, et celles qui reviennent comptent double.
  const candImpact: Candidat[] = communautes.map((x) => ({
    cibleType: "communaute",
    cibleId: x.id,
    libelle: x.c.nom,
    detail: `${nb(x.c.presences.size, "personne touchée", "personnes touchées")} · ${nb(x.fideles, "revenue", "revenues")} au moins 2 fois`,
    score: x.c.presences.size + x.fideles,
  }));

  const selection: Record<Categorie, Candidat[]> = { evenement: candEvenements, communaute: candCommunautes, revelation: candRevelation, impact: candImpact };
  await db.$transaction([
    db.nomine.deleteMany({ where: { editionId } }),
    db.nomine.createMany({
      data: ORDRE_CATEGORIES.flatMap((categorie) =>
        [...selection[categorie]]
          .sort((a, b) => b.score - a.score)
          .slice(0, NOMINES_PAR_CATEGORIE)
          .map((n, i) => ({ editionId, categorie, ...n, rang: i + 1 })),
      ),
    }),
  ]);
  return Object.fromEntries(ORDRE_CATEGORIES.map((c) => [c, Math.min(NOMINES_PAR_CATEGORIE, selection[c].length)])) as Record<Categorie, number>;
}

// Qui peut voter (décision du 11/12) : au moins une présence vérifiée pendant l'année de l'édition.
// Évite les comptes créés pour voter et les passeports express saisis par un organisateur.
export async function peutVoter(userId: string, annee: number) {
  const debut = new Date(Date.UTC(annee, 0, 1));
  const fin = new Date(Date.UTC(annee + 1, 0, 1));
  return (await db.presence.count({ where: { userId, ...PRESENCE_VERIFIEE, evenement: { statut: "publie", debut: { gte: debut, lt: fin } } } })) > 0;
}

export async function editionCourante() {
  return db.editionTrophees.findFirst({
    where: { statut: { in: ["vote_ouvert", "close", "publiee"] } },
    orderBy: { annee: "desc" },
    include: { nomines: { orderBy: [{ categorie: "asc" }, { rang: "asc" }], include: { _count: { select: { votes: true } } } } },
  });
}

// Lauréat de chaque catégorie : le plus de votes, à égalité le meilleur score de présélection.
export function laureats<T extends { categorie: string; score: number; _count: { votes: number } }>(nomines: T[]) {
  const res = new Map<string, T>();
  for (const n of nomines) {
    const actuel = res.get(n.categorie);
    if (!actuel || n._count.votes > actuel._count.votes || (n._count.votes === actuel._count.votes && n.score > actuel.score)) res.set(n.categorie, n);
  }
  return res;
}
