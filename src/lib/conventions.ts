import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { PRESENCE_VERIFIEE } from "@/lib/presences";

// Indicateurs qu'un engagement peut suivre : mesurés automatiquement sur la période de la convention.
export const INDICATEURS = {
  nb_evenements: "Événements organisés à l'IFT",
  participants_uniques: "Participants uniques",
  note_moyenne: "Note moyenne des avis",
} as const;
export type Indicateur = keyof typeof INDICATEURS;
export const estIndicateur = (v: unknown): v is Indicateur => typeof v === "string" && v in INDICATEURS;

export const JOUR = 86_400_000;
// Une convention passe « à renouveler » 60 jours avant son échéance.
export const PREAVIS_JOURS = 60;

export type StatutAffiche = "brouillon" | "active" | "a_renouveler" | "expiree" | "resiliee";
export const LIBELLE_STATUT_CONVENTION: Record<StatutAffiche, string> = {
  brouillon: "Brouillon",
  active: "Active",
  a_renouveler: "À renouveler",
  expiree: "Expirée",
  resiliee: "Résiliée",
};
export const STYLE_STATUT_CONVENTION: Record<StatutAffiche, string> = {
  brouillon: "bg-trait",
  active: "bg-ift text-white",
  a_renouveler: "bg-alerte-doux",
  expiree: "bg-danger-doux",
  resiliee: "bg-trait",
};

// L'échéance est un jour inclus : la convention expire le lendemain à 0 h (heure de Lomé = UTC).
export function statutAffiche(c: { statut: "brouillon" | "active" | "resiliee"; dateEcheance: Date }, maintenant: number): StatutAffiche {
  if (c.statut !== "active") return c.statut;
  const fin = c.dateEcheance.getTime() + JOUR;
  if (maintenant >= fin) return "expiree";
  if (fin - maintenant <= PREAVIS_JOURS * JOUR) return "a_renouveler";
  return "active";
}

export function joursRestants(dateEcheance: Date, maintenant: number) {
  return Math.ceil((dateEcheance.getTime() + JOUR - maintenant) / JOUR);
}

// Date « AAAA-MM-JJ » d'un champ de formulaire, à 0 h UTC. Refuse les dates impossibles (31 février...).
export function lireJour(v: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? d : null;
}
export const jourIso = (d: Date) => d.toISOString().slice(0, 10);

const jour = z.string().trim().refine((v) => lireJour(v) !== null, "Date invalide.");

export const schemaEngagement = z
  .object({
    partie: z.enum(["ift", "communaute"]),
    description: z.string().trim().min(3, "Décris l'engagement.").max(300),
    indicateur: z.union([z.literal(""), z.enum(Object.keys(INDICATEURS) as [Indicateur, ...Indicateur[]])]),
    cible: z.string().trim(),
  })
  .superRefine((e, ctx) => {
    if (e.indicateur && !(Number(e.cible.replace(",", ".")) > 0)) {
      ctx.addIssue({ code: "custom", path: ["cible"], message: "Cible chiffrée attendue." });
    }
  });

export const schemaConvention = z
  .object({
    communauteId: z.string().min(1, "Choisis la communauté."),
    objet: z.string().trim().min(5, "Précise l'objet de la convention.").max(300),
    dateSignature: z.union([z.literal(""), jour]),
    dateEffet: jour,
    dateEcheance: jour,
    statut: z.enum(["brouillon", "active"]),
    notes: z.string().trim().max(2000),
  })
  .superRefine((c, ctx) => {
    const effet = lireJour(c.dateEffet);
    const echeance = lireJour(c.dateEcheance);
    if (effet && echeance && echeance <= effet) {
      ctx.addIssue({ code: "custom", path: ["dateEcheance"], message: "L'échéance doit suivre la date d'effet." });
    }
  });

// Valeur réelle d'un indicateur pour une communauté, entre deux dates (événements publiés uniquement).
export async function mesurer(indicateur: Indicateur, communauteId: string, debut: Date, fin: Date) {
  const periode = { communauteId, statut: "publie" as const, debut: { gte: debut, lt: fin } };
  if (indicateur === "nb_evenements") return db.evenement.count({ where: periode });
  if (indicateur === "participants_uniques") {
    // Présences vérifiées seulement : un passeport express non confirmé ne compte pas pour un engagement.
    const p = await db.presence.findMany({ where: { evenement: periode, ...PRESENCE_VERIFIEE }, distinct: ["userId"], select: { userId: true } });
    return p.length;
  }
  const r = await db.avis.aggregate({ where: { masque: false, evenement: periode }, _avg: { note: true } });
  return r._avg.note;
}

// Engagements chiffrés d'une convention, avec la valeur mesurée depuis la date d'effet.
export async function suiviEngagements(
  c: { communauteId: string; dateEffet: Date; dateEcheance: Date; engagements: { id: string; indicateur: string | null; cible: number | null }[] },
  maintenant: number,
) {
  const fin = new Date(Math.min(c.dateEcheance.getTime() + JOUR, maintenant));
  const res = new Map<string, { valeur: number | null; atteint: boolean }>();
  await Promise.all(
    c.engagements.map(async (e) => {
      if (!estIndicateur(e.indicateur) || e.cible === null) return;
      const valeur = fin > c.dateEffet ? await mesurer(e.indicateur, c.communauteId, c.dateEffet, fin) : 0;
      res.set(e.id, { valeur, atteint: valeur !== null && valeur >= e.cible });
    }),
  );
  return res;
}

// Pour le rapport annuel : conventions en cours et engagements chiffrés atteints.
export async function resumeConventions(maintenant: number) {
  const conventions = await db.convention.findMany({
    where: { statut: "active", dateEcheance: { gte: new Date(maintenant - JOUR) } },
    select: { communauteId: true, dateEffet: true, dateEcheance: true, engagements: { select: { id: true, indicateur: true, cible: true } } },
  });
  let mesures = 0;
  let tenus = 0;
  for (const c of conventions) {
    const suivi = await suiviEngagements(c, maintenant);
    mesures += suivi.size;
    tenus += [...suivi.values()].filter((s) => s.atteint).length;
  }
  return { actives: conventions.length, mesures, tenus };
}

// Pour « À faire » : conventions actives dont l'échéance tombe dans le préavis, ou déjà passée.
export async function conventionsAEcheance(maintenant: number) {
  // Même seuil que statutAffiche : échéance incluse, donc fin = échéance + 1 jour.
  return db.convention.count({ where: { statut: "active", dateEcheance: { lte: new Date(maintenant + (PREAVIS_JOURS - 1) * JOUR) } } });
}
