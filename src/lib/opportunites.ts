import "server-only";
import { cacheTag } from "next/cache";
import { z } from "zod";
import { slugifier, THEMES } from "@/lib/communautes";
import { db } from "@/lib/db";
import { STATUTS } from "@/lib/passeports";

// Opportunités (série 1, 15) : appels à projets, bourses, résidences, concours, publiés par l'IFT
// ou un partenaire validé. Annoncées sur la page publique et dans la lettre d'info.
export const TAG_OPPORTUNITES = "opportunites";

export const TYPES_OPPORTUNITE = {
  appel_projets: "Appel à projets",
  bourse: "Bourse",
  residence: "Résidence",
  concours: "Concours",
  formation: "Formation",
  autre: "Autre",
} as const;
export type TypeOpportunite = keyof typeof TYPES_OPPORTUNITE;

const JOUR = 86_400_000;

export const schemaOpportunite = z.object({
  titre: z.string().trim().min(5, "Titre trop court.").max(120, "120 caractères maximum."),
  type: z.enum(Object.keys(TYPES_OPPORTUNITE) as [TypeOpportunite, ...TypeOpportunite[]], { error: "Choisis un type." }),
  description: z.string().trim().min(40, "Décris l'opportunité en 40 caractères minimum.").max(3000),
  themes: z.array(z.enum(THEMES)).max(5, "5 thèmes maximum."),
  situations: z.array(z.enum(Object.keys(STATUTS) as [keyof typeof STATUTS, ...(keyof typeof STATUTS)[]])).max(5).default([]),
  communautesCiblees: z.array(z.string().max(40)).max(20, "20 communautés maximum.").default([]),
  lien: z
    .string()
    .trim()
    .transform((v) => v || undefined)
    .pipe(z.url({ protocol: /^https?$/, error: "Lien invalide (doit commencer par https://)." }).optional()),
  dateLimite: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Date invalide."),
});

export async function slugOpportunite(titre: string) {
  const base = slugifier(titre).slice(0, 50) || "opportunite";
  const pris = new Set((await db.opportunite.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } })).map((o) => o.slug));
  if (!pris.has(base)) return base;
  let n = 2;
  while (pris.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

const champs = {
  slug: true,
  titre: true,
  type: true,
  description: true,
  themes: true,
  situations: true,
  communautesCiblees: true,
  lien: true,
  dateLimite: true,
  createdAt: true,
  partenaire: { select: { nom: true } },
} as const;

// Publiées et encore ouvertes (date limite incluse, ou sans date limite). Le jour d'aujourd'hui est passé
// en paramètre : la page publique reste en cache pour la journée.
export async function opportunitesOuvertes(jour: number) {
  "use cache";
  cacheTag(TAG_OPPORTUNITES);
  return db.opportunite.findMany({
    where: { statut: "publiee", OR: [{ dateLimite: null }, { dateLimite: { gte: new Date(jour) } }] },
    orderBy: [{ dateLimite: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
    select: champs,
  });
}

export async function opportunitePublique(slug: string) {
  "use cache";
  cacheTag(TAG_OPPORTUNITES);
  return db.opportunite.findFirst({ where: { slug, statut: "publiee" }, select: champs });
}

export const debutDuJour = (ms: number) => Math.floor(ms / JOUR) * JOUR;
export const joursAvant = (d: Date, maintenant: number) => Math.round((d.getTime() - debutDuJour(maintenant)) / JOUR);
