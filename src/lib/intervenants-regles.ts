import { z } from "zod";

// Annuaire des intervenants : règles sans dépendance serveur (testées à part).

const lien = z
  .string()
  .trim()
  .max(300)
  .optional()
  .transform((v) => v || undefined)
  .pipe(z.url({ protocol: /^https$/, error: "Lien invalide (doit commencer par https://)." }).optional());

export const schemaIntervenant = z.object({
  nom: z.string().trim().min(3, "Nom complet, 3 caractères au moins.").max(80),
  fonction: z.string().trim().max(120).optional().transform((v) => v || null),
  bio: z.string().trim().min(40, "Une courte présentation : 40 caractères au moins.").max(1500, "1 500 caractères maximum."),
  sujets: z
    .string()
    .max(300)
    .transform((v) => [...new Set(v.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean))].slice(0, 8))
    .refine((l) => l.length > 0, "Indique au moins un sujet."),
  email: z.email("Adresse email invalide.").trim().toLowerCase().max(200),
  communauteId: z.string().optional().transform((v) => v || null),
  linkedin: lien,
  github: lien,
  site: lien,
});

export type DonneesIntervenant = z.infer<typeof schemaIntervenant>;

export const extraireLiens = (d: Pick<DonneesIntervenant, "linkedin" | "github" | "site">) =>
  Object.fromEntries(Object.entries({ linkedin: d.linkedin, github: d.github, site: d.site }).filter(([, v]) => v)) as Record<string, string>;

// « Ama K. Mensah » -> « ama-k-mensah »
export function slugIntervenant(nom: string) {
  return (
    nom
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "intervenant"
  );
}
