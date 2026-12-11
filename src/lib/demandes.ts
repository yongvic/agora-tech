import "server-only";
import { z } from "zod";
import { estUrlAffiche } from "@/lib/affiches-regles";
import { db } from "@/lib/db";
import type { Prisma, StatutDemande } from "@/generated/prisma/client";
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
    // Adresse d'une affiche déjà envoyée : seules nos propres affiches sont gardées, le reste est ignoré.
    affiche: z
      .string()
      .optional()
      .transform((v) => (estUrlAffiche(v) ? v : null)),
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

// Transitions de statut : chaque écriture est conditionnée au statut attendu, dans la même opération.
// Deux personnes qui agissent en même temps (admin qui valide, responsable qui annule) ne peuvent donc
// jamais laisser un événement publié derrière une demande refusée ou annulée.
export const MESSAGE_DEJA_TRAITEE = "Cette demande vient d'être traitée par quelqu'un d'autre : recharge la page.";

type ResultatPublication =
  | { ok: true; slug: string }
  | { ok: false; conflits: Awaited<ReturnType<typeof conflitsSalle>>; message: string; dejaTraitee?: boolean };

// Valide la demande et publie l'événement (même transaction), si elle est toujours dans un des statuts attendus
// (« en_attente » pour l'IFT, « contre_proposition » quand le responsable accepte) et si le créneau est libre.
export async function validerEtPublier(
  demandeId: string,
  adminId: string | null,
  options: { statutsAttendus: StatutDemande[]; creneau?: { debut: Date; fin: Date } },
): Promise<ResultatPublication> {
  return db.$transaction(async (tx) => {
    // Verrou sur la demande d'abord (même ordre partout : demande, puis salle).
    const [verrou] = await tx.$queryRaw<{ statut: StatutDemande }[]>`SELECT statut FROM demande_salle WHERE id = ${demandeId} FOR UPDATE`;
    if (!verrou || !options.statutsAttendus.includes(verrou.statut)) {
      return { ok: false as const, conflits: [], message: MESSAGE_DEJA_TRAITEE, dejaTraitee: true };
    }
    const d = await tx.demandeSalle.findUniqueOrThrow({ where: { id: demandeId } });
    const debut = options.creneau?.debut ?? d.debut;
    const fin = options.creneau?.fin ?? d.fin;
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
        affiche: d.affiche,
      },
      select: { slug: true },
    });
    return { ok: true as const, slug: evenement.slug };
  });
}

// Changement de statut simple (refus, contre-proposition, annulation d'une demande non validée) :
// n'a lieu que si la demande est encore dans un des statuts attendus. Renvoie false sinon.
export async function changerStatutDemande(
  demandeId: string,
  statutsAttendus: StatutDemande[],
  data: Prisma.DemandeSalleUncheckedUpdateManyInput,
  filtre: Prisma.DemandeSalleWhereInput = {},
) {
  const r = await db.demandeSalle.updateMany({ where: { ...filtre, id: demandeId, statut: { in: statutsAttendus } }, data });
  return r.count === 1;
}

// Annulation d'un événement publié (décision du 10/12) : le responsable peut annuler jusqu'au début ;
// après le début, seul l'IFT le peut, avec un motif. L'événement reste visible comme « annulé », les
// inscriptions sont fermées et la salle est libérée (la demande passe en « annulée »).
export type ResultatAnnulation = { ok: true; slug: string } | { ok: false; message: string };

export async function annulerEvenementPublie(demandeId: string, par: { admin: boolean; motif?: string | null }): Promise<ResultatAnnulation> {
  return db.$transaction(async (tx) => {
    const [verrou] = await tx.$queryRaw<{ statut: StatutDemande }[]>`SELECT statut FROM demande_salle WHERE id = ${demandeId} FOR UPDATE`;
    const d = await tx.demandeSalle.findUnique({ where: { id: demandeId }, select: { evenement: { select: { id: true, slug: true, debut: true } } } });
    if (!verrou || verrou.statut !== "validee" || !d?.evenement) return { ok: false as const, message: "Cet événement n'est plus publié." };
    const commence = d.evenement.debut.getTime() <= Date.now();
    const motif = par.motif?.trim() || null;
    if (commence && !par.admin) {
      return { ok: false as const, message: "L'événement a commencé : seul l'IFT peut encore l'annuler." };
    }
    if (commence && !motif) {
      return { ok: false as const, message: "L'événement a commencé : indiquez le motif de l'annulation." };
    }
    await tx.demandeSalle.update({ where: { id: demandeId }, data: { statut: "annulee", ...(motif ? { motif } : {}) } });
    await tx.evenement.update({ where: { id: d.evenement.id }, data: { statut: "annule" } });
    return { ok: true as const, slug: d.evenement.slug };
  });
}
