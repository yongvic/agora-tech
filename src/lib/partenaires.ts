import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";

// Partenaires et sponsors (séries 3, 5, 6, 15).
export const TYPES_SOUTIEN = {
  financement: "Financement",
  salle: "Salle ou lieu",
  materiel: "Matériel",
  intervenants: "Intervenants",
  autre: "Autre",
} as const;
export type TypeSoutien = keyof typeof TYPES_SOUTIEN;

export const schemaPartenaire = z.object({
  nom: z.string().trim().min(2, "Nom trop court.").max(80),
  secteur: z.string().trim().min(2, "Indique le secteur.").max(80),
  siteWeb: z
    .string()
    .trim()
    .transform((v) => v || undefined)
    .pipe(z.url({ protocol: /^https?$/, error: "Adresse web invalide (doit commencer par https://)." }).optional()),
  description: z.string().trim().min(40, "Présente l'organisation en 40 caractères minimum.").max(1500),
});

export const schemaProposition = z.object({
  communauteId: z.string().min(1, "Choisis une communauté."),
  type: z.enum(Object.keys(TYPES_SOUTIEN) as [TypeSoutien, ...TypeSoutien[]], { error: "Choisis un type de soutien." }),
  message: z.string().trim().min(30, "Explique ta proposition en 30 caractères minimum.").max(2000),
});

// Annuaire pour les partenaires : communautés validées avec leurs chiffres publics (aucune donnée nominative).
export async function annuaireCommunautes(maintenant: number) {
  const communautes = await db.communaute.findMany({
    where: { statut: "validee" },
    orderBy: { nom: "asc" },
    select: {
      id: true,
      slug: true,
      nom: true,
      description: true,
      themes: true,
      evenements: { where: { statut: "publie", fin: { lt: new Date(maintenant) } }, select: { id: true } },
      conventions: { where: { statut: "active", dateEcheance: { gte: new Date(maintenant - 86_400_000) } }, select: { id: true } },
    },
  });
  const ids = communautes.flatMap((c) => c.evenements.map((e) => e.id));
  const [presences, avis] = await Promise.all([
    db.presence.findMany({ where: { evenementId: { in: ids } }, select: { userId: true, evenement: { select: { communauteId: true } } } }),
    db.avis.findMany({ where: { masque: false, evenementId: { in: ids } }, select: { note: true, evenement: { select: { communauteId: true } } } }),
  ]);
  return communautes.map((c) => {
    const uniques = new Set(presences.filter((p) => p.evenement.communauteId === c.id).map((p) => p.userId)).size;
    const notes = avis.filter((a) => a.evenement.communauteId === c.id).map((a) => a.note);
    return {
      id: c.id,
      slug: c.slug,
      nom: c.nom,
      description: c.description,
      themes: c.themes,
      evenements: c.evenements.length,
      participants: uniques,
      note: notes.length ? notes.reduce((s, n) => s + n, 0) / notes.length : null,
      avis: notes.length,
      conventionnee: c.conventions.length > 0,
    };
  });
}
