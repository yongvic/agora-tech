import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { THEMES } from "@/lib/communautes";
import { conflitsSalle, FORMATS, heure, jourCourt, lireDateLocale, slugEvenementLibre } from "@/lib/evenements";

const dateLocale = z.string().transform((v, ctx) => {
  const d = lireDateLocale(v);
  if (!d) {
    ctx.addIssue({ code: "custom", message: "Date et heure invalides." });
    return z.NEVER;
  }
  return d;
});

export const schemaDemande = z
  .object({
    communauteId: z.string().min(1, "Choisis la communauté."),
    salleId: z.string().min(1, "Choisis une salle."),
    debut: dateLocale,
    fin: dateLocale,
    montageDebut: z
      .string()
      .optional()
      .transform((v) => (v ? lireDateLocale(v) : null)),
    titre: z.string().trim().min(4, "Titre trop court.").max(120, "120 caractères maximum."),
    format: z.enum(FORMATS, { error: "Choisis un format." }),
    themes: z.array(z.enum(THEMES)).min(1, "Choisis au moins un thème.").max(5, "5 thèmes maximum."),
    description: z.string().trim().min(40, "Décris l'événement en 40 caractères minimum.").max(3000),
    capacite: z.coerce.number().int().min(1, "Capacité invalide."),
    besoins: z.string().trim().max(1000).optional(),
  })
  .superRefine((d, ctx) => {
    if (d.fin <= d.debut) ctx.addIssue({ code: "custom", path: ["fin"], message: "La fin doit être après le début." });
    if (d.fin.getTime() - d.debut.getTime() > 14 * 3600_000)
      ctx.addIssue({ code: "custom", path: ["fin"], message: "14 heures maximum par demande." });
    if (d.debut.getTime() < Date.now() + 24 * 3600_000)
      ctx.addIssue({ code: "custom", path: ["debut"], message: "La demande doit être faite au moins 24 h à l'avance." });
    if (d.montageDebut && (d.montageDebut > d.debut || d.debut.getTime() - d.montageDebut.getTime() > 4 * 3600_000))
      ctx.addIssue({ code: "custom", path: ["montageDebut"], message: "Le montage commence avant le début, 4 h maximum." });
  });

// Valide la demande et publie l'événement (même transaction), si le créneau est toujours libre.
// Renvoie la liste des conflits si la salle est déjà prise.
export async function validerEtPublier(demandeId: string, adminId: string | null, creneau?: { debut: Date; fin: Date }) {
  return db.$transaction(async (tx) => {
    const d = await tx.demandeSalle.findUniqueOrThrow({ where: { id: demandeId } });
    const debut = creneau?.debut ?? d.debut;
    const fin = creneau?.fin ?? d.fin;
    // Le montage garde le même écart avant le début quand le créneau change.
    const montageDebut = d.montageDebut ? new Date(debut.getTime() - (d.debut.getTime() - d.montageDebut.getTime())) : null;
    // Un créneau déjà passé ne peut plus être publié (validation tardive, proposition acceptée trop tard).
    if (debut.getTime() <= Date.now()) {
      return { ok: false as const, conflits: [], message: "Ce créneau est déjà passé." };
    }

    // Verrou sur la salle : deux validations simultanées du même créneau ne peuvent pas passer toutes les deux.
    await tx.$executeRaw`SELECT id FROM salle WHERE id = ${d.salleId} FOR UPDATE`;
    const conflits = await conflitsSalle(d.salleId, montageDebut ?? debut, fin, d.id, tx);
    if (conflits.length > 0) {
      const c = conflits[0];
      return { ok: false as const, conflits, message: `Conflit : la salle est déjà réservée (${c.communaute.nom}, ${jourCourt(c.debut)} ${heure(c.debut)}).` };
    }

    await tx.demandeSalle.update({
      where: { id: d.id },
      data: { statut: "validee", debut, fin, montageDebut, traiteePar: adminId ?? d.traiteePar, traiteeLe: new Date() },
    });
    const evenement = await tx.evenement.create({
      data: {
        slug: await slugEvenementLibre(d.titre, debut, tx),
        demandeId: d.id,
        communauteId: d.communauteId,
        salleId: d.salleId,
        titre: d.titre,
        description: d.description,
        format: d.format,
        themes: d.themes,
        debut,
        fin,
        capacite: d.capacite,
      },
      select: { slug: true },
    });
    return { ok: true as const, slug: evenement.slug };
  });
}

// Annulation d'un événement déjà publié : il reste visible comme « annulé », les inscriptions sont fermées
// et la salle est libérée (la demande passe en « annulée », elle ne bloque plus le créneau).
export async function annulerEvenementPublie(demandeId: string) {
  return db.$transaction(async (tx) => {
    const d = await tx.demandeSalle.findUnique({ where: { id: demandeId }, select: { statut: true, evenement: { select: { id: true, slug: true } } } });
    if (!d || d.statut !== "validee" || !d.evenement) return null;
    await tx.demandeSalle.update({ where: { id: demandeId }, data: { statut: "annulee" } });
    await tx.evenement.update({ where: { id: d.evenement.id }, data: { statut: "annule" } });
    return d.evenement.slug;
  });
}
