import "server-only";
import { z } from "zod";
import { THEMES } from "@/lib/communautes";
import { db } from "@/lib/db";
import { conflitsSalle, FORMATS, heure, jourCourt, lireDateLocale } from "@/lib/evenements";
import { confirmeeDOffice } from "@/lib/inscriptions";

// Modification d'un événement publié (décision du 11/12) :
// - le responsable modifie titre, description, format, thèmes et capacité jusqu'au début ;
// - l'IFT peut en plus déplacer l'horaire (salle vérifiée, inscrits prévenus).
// Le slug ne change jamais : les liens déjà partagés restent valables.

export const schemaModification = z.object({
  titre: z.string().trim().min(4, "Titre trop court.").max(120, "120 caractères maximum."),
  description: z.string().trim().min(40, "Décris l'événement en 40 caractères minimum.").max(3000),
  format: z.enum(FORMATS, { error: "Choisis un format." }),
  themes: z.array(z.enum(THEMES)).min(1, "Choisis au moins un thème.").max(5, "5 thèmes maximum."),
  capacite: z.coerce.number().int().min(1, "Capacité invalide."),
  debut: z.string().optional(),
  fin: z.string().optional(),
});
export type DonneesModification = z.infer<typeof schemaModification>;

export type ResultatModification =
  | { ok: true; slug: string; horaireChange: boolean; promus: string[] }
  | { ok: false; message: string; champ?: string };

export async function modifierEvenement(evenementId: string, par: { admin: boolean }, d: DonneesModification): Promise<ResultatModification> {
  return db.$transaction(async (tx) => {
    // Même ordre de verrous que la validation : demande, puis salle, puis événement.
    const ev0 = await tx.evenement.findUnique({ where: { id: evenementId }, select: { demandeId: true } });
    if (!ev0) return { ok: false as const, message: "Événement introuvable." };
    if (ev0.demandeId) await tx.$executeRaw`SELECT id FROM demande_salle WHERE id = ${ev0.demandeId} FOR UPDATE`;
    const ev = await tx.evenement.findUniqueOrThrow({
      where: { id: evenementId },
      select: { id: true, slug: true, statut: true, debut: true, fin: true, salleId: true, demande: { select: { id: true, debut: true, montageDebut: true } }, salle: { select: { capacite: true } } },
    });
    if (ev.statut !== "publie") return { ok: false as const, message: "Cet événement n'est plus publié." };
    if (ev.debut.getTime() <= Date.now()) return { ok: false as const, message: "L'événement a commencé : il ne peut plus être modifié." };

    // Horaire : réservé à l'IFT ; ignoré s'il n'a pas changé.
    let debut = ev.debut;
    let fin = ev.fin;
    if (par.admin && d.debut && d.fin) {
      const nd = lireDateLocale(d.debut);
      const nf = lireDateLocale(d.fin);
      if (!nd || !nf || nf <= nd) return { ok: false as const, message: "Horaire invalide : la fin doit suivre le début.", champ: "fin" };
      if (nd.getTime() <= Date.now()) return { ok: false as const, message: "Le nouvel horaire est déjà passé.", champ: "debut" };
      if (nf.getTime() - nd.getTime() > 14 * 3600_000) return { ok: false as const, message: "14 heures maximum.", champ: "fin" };
      debut = nd;
      fin = nf;
    }
    const horaireChange = debut.getTime() !== ev.debut.getTime() || fin.getTime() !== ev.fin.getTime();
    const montageDebut = ev.demande?.montageDebut ? new Date(debut.getTime() - (ev.demande.debut.getTime() - ev.demande.montageDebut.getTime())) : null;
    if (horaireChange && ev.salleId) {
      await tx.$executeRaw`SELECT id FROM salle WHERE id = ${ev.salleId} FOR UPDATE`;
      const conflits = await conflitsSalle(ev.salleId, montageDebut ?? debut, fin, ev.demande?.id, tx);
      if (conflits.length) {
        const c = conflits[0];
        return { ok: false as const, message: `La salle est déjà réservée sur ce créneau (${c.communaute.nom}, ${jourCourt(c.debut)} ${heure(c.debut)}).`, champ: "debut" };
      }
    }

    await tx.$executeRaw`SELECT id FROM evenement WHERE id = ${ev.id} FOR UPDATE`;
    const inscrits = await tx.inscription.count({ where: { evenementId: ev.id, statut: "inscrit" } });
    if (ev.salle && d.capacite > ev.salle.capacite) return { ok: false as const, message: `La salle accueille ${ev.salle.capacite} personnes au maximum.`, champ: "capacite" };
    if (d.capacite < inscrits) return { ok: false as const, message: `${inscrits} personnes sont déjà inscrites : la capacité ne peut pas descendre plus bas.`, champ: "capacite" };

    await tx.evenement.update({ where: { id: ev.id }, data: { titre: d.titre, description: d.description, format: d.format, themes: d.themes, capacite: d.capacite, debut, fin } });
    if (ev.demande) {
      await tx.demandeSalle.update({ where: { id: ev.demande.id }, data: { titre: d.titre, description: d.description, format: d.format, themes: d.themes, capacite: d.capacite, debut, fin, montageDebut } });
    }

    // Capacité augmentée : la liste d'attente avance d'autant.
    const promus: string[] = [];
    const places = d.capacite - inscrits;
    if (places > 0) {
      const suivants = await tx.inscription.findMany({ where: { evenementId: ev.id, statut: "en_attente" }, orderBy: { createdAt: "asc" }, take: places, select: { id: true, userId: true } });
      for (const s of suivants) {
        await tx.inscription.update({ where: { id: s.id }, data: { statut: "inscrit", confirmeLe: confirmeeDOffice(debut) ? new Date() : null } });
        promus.push(s.userId);
      }
    }
    // Horaire déplacé : les confirmations déjà données ne valent plus pour le nouveau jour si la J-2 n'est pas passée.
    if (horaireChange && !confirmeeDOffice(debut)) {
      await tx.inscription.updateMany({ where: { evenementId: ev.id, statut: "inscrit" }, data: { confirmeLe: null } });
    }
    return { ok: true as const, slug: ev.slug, horaireChange, promus };
  });
}

// Message libre de l'organisateur (ou de l'IFT) aux inscrits : changement de salle, retard, consigne.
export const schemaMessage = z.object({
  sujet: z.string().trim().min(4, "Objet trop court.").max(120),
  texte: z.string().trim().min(10, "Message trop court.").max(2000, "2 000 caractères maximum."),
  attente: z.enum(["oui", "non"]).optional(),
});
