import "server-only";
import { cacheTag } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { REGEX_TELEPHONE } from "@/lib/validation";
import { themesCommuns } from "@/lib/identite-communaute";

// Thèmes proposés (filtres de l'accueil et de l'annuaire).
export const THEMES = ["IA", "Web", "Mobile", "Data", "Cyber", "Design", "Cloud", "Robotique", "Hardware", "Autre"] as const;

export const RESEAUX = ["linkedin", "facebook", "x", "instagram", "github", "whatsapp"] as const;
export type Reseaux = Partial<Record<(typeof RESEAUX)[number], string>>;

export const TAG_COMMUNAUTES = "communautes";
export const tagCommunaute = (slug: string) => `communaute:${slug}`;

const urlFacultative = z
  .string()
  .trim()
  .transform((v) => (v === "" ? undefined : v))
  .pipe(z.url({ protocol: /^https?$/, error: "Adresse web invalide (doit commencer par https://)." }).optional());

// Champs modifiables d'une vitrine (candidature et espace responsable).
export const schemaVitrine = z.object({
  description: z
    .string()
    .trim()
    .min(40, "Présente la communauté en 40 caractères minimum.")
    .max(1500, "1 500 caractères maximum."),
  themes: z
    .array(z.enum(THEMES, { error: "Thème inconnu." }))
    .min(1, "Choisis au moins un thème.")
    .max(5, "5 thèmes maximum."),
  siteWeb: urlFacultative,
  ...Object.fromEntries(RESEAUX.map((r) => [r, urlFacultative])),
});

export const schemaCandidature = schemaVitrine.extend({
  nom: z.string().trim().min(2, "Nom trop court.").max(80, "80 caractères maximum."),
  contactNom: z.string().trim().min(2, "Indique le nom du responsable."),
  contactEmail: z.email("Adresse email invalide.").trim().toLowerCase(),
  contactTelephone: z.string().trim().regex(REGEX_TELEPHONE, "Numéro invalide (ex. +228 90 00 00 00)."),
  consentement: z.literal("on", { error: "Ton accord est nécessaire." }),
});

export function extraireReseaux(donnees: Record<string, unknown>): Reseaux {
  const reseaux: Reseaux = {};
  for (const r of RESEAUX) {
    const v = donnees[r];
    if (typeof v === "string" && v) reseaux[r] = v;
  }
  return reseaux;
}

// « Femmes & Code Togo » -> « femmes-code-togo »
export function slugifier(nom: string) {
  return (
    nom
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "communaute"
  );
}

export async function slugLibre(nom: string) {
  const base = slugifier(nom);
  const pris = await db.communaute.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } });
  const existants = new Set(pris.map((p) => p.slug));
  if (!existants.has(base)) return base;
  let n = 2;
  while (existants.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

// ---------- Lectures publiques, mises en cache (vidées par updateTag à chaque modification) ----------

const champsPublics = {
  id: true,
  slug: true,
  nom: true,
  description: true,
  descriptionEn: true,
  logo: true,
  couleurAccent: true,
  frequence: true,
  themes: true,
  siteWeb: true,
  reseaux: true,
  traiteeLe: true,
} as const;

export async function listerCommunautesPubliques() {
  "use cache";
  cacheTag(TAG_COMMUNAUTES);
  return db.communaute.findMany({ where: { statut: "validee" }, orderBy: { nom: "asc" }, select: champsPublics });
}

export async function communautePublique(slug: string) {
  "use cache";
  cacheTag(TAG_COMMUNAUTES, tagCommunaute(slug));
  return db.communaute.findFirst({ where: { slug, statut: "validee" }, select: { ...champsPublics, modeAdhesion: true, questionsAdhesion: true } });
}

export async function prochesDe(communaute: { id: string; themes: string[] }) {
  const autres = await listerCommunautesPubliques();
  return autres.filter(c => c.id !== communaute.id)
    .map(c => ({ c, score: themesCommuns(communaute.themes, c.themes) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3).map(({ c }) => c);
}

export async function galerieCommunaute(communauteId: string, maintenant: number) {
  return db.photo.findMany({
    where: {
      consentementGalerie: true, description: { not: null },
      evenement: { communauteId, statut: "publie", debut: { lte: new Date(maintenant) } },
    },
    orderBy: [{ evenement: { debut: "desc" } }, { ordre: "asc" }, { id: "asc" }],
    take: 6,
    select: { id: true, url: true, description: true, evenement: { select: { slug: true, titre: true } } },
  });
}

export function initiales(nom: string) {
  return nom
    .trim()
    .split(/\s+/)
    .filter((m) => /[A-Za-zÀ-ÿ0-9]/.test(m[0] ?? ""))
    .map((m) => m[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}
