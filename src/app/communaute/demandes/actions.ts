"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { annulerEvenementPublie, schemaDemande, validerEtPublier } from "@/lib/demandes";
import { conflitsSalle, heure, jourCourt, tagEvenement, TAG_EVENEMENTS } from "@/lib/evenements";
import { exigerRole } from "@/lib/session";
import { synchroniserApres } from "@/lib/notion/sync";
import { notifierAnnulationParSlug, notifierNouvelleDemande } from "@/lib/canaux/notifications";

export type EtatDemande = { message?: string; erreurs?: Record<string, string>; valeurs?: Record<string, string | string[]> };

// Le demandeur doit être responsable de la communauté, et la communauté validée.
async function communauteGeree(userId: string, communauteId: string) {
  return db.communaute.findFirst({
    where: { id: communauteId, statut: "validee", responsables: { some: { userId } } },
    select: { id: true },
  });
}

// R-02 Nouvelle demande de salle.
export async function creerDemande(_etat: EtatDemande, formData: FormData): Promise<EtatDemande> {
  const { user } = await exigerRole("responsable", "admin_ift");
  const brut = { ...Object.fromEntries(formData), themes: formData.getAll("themes").map(String) };
  const valeurs: Record<string, string | string[]> = {};
  for (const [k, v] of Object.entries(brut)) if (!k.startsWith("$")) valeurs[k] = Array.isArray(v) ? v : String(v);

  const r = schemaDemande.safeParse(brut);
  if (!r.success) {
    const erreurs: Record<string, string> = {};
    for (const i of r.error.issues as z.core.$ZodIssue[]) erreurs[String(i.path[0])] ??= i.message;
    return { erreurs, valeurs };
  }
  const d = r.data;
  if (!(await communauteGeree(user.id, d.communauteId))) {
    return { message: "Tu ne peux faire de demande que pour une communauté validée dont tu es responsable.", valeurs };
  }
  const salle = await db.salle.findFirst({ where: { id: d.salleId, active: true }, select: { capacite: true } });
  if (!salle) return { erreurs: { salleId: "Salle indisponible." }, valeurs };
  if (d.capacite > salle.capacite) {
    return { erreurs: { capacite: `Cette salle accueille ${salle.capacite} personnes au maximum.` }, valeurs };
  }
  const conflits = await conflitsSalle(d.salleId, d.montageDebut ?? d.debut, d.fin);
  if (conflits.length > 0) {
    const c = conflits[0];
    return {
      message: `Cette salle est déjà réservée sur ce créneau (${jourCourt(c.debut)}, ${heure(c.montageDebut ?? c.debut)} à ${heure(c.fin)}). Choisis un autre horaire ou une autre salle.`,
      valeurs,
    };
  }

  const demande = await db.demandeSalle.create({
    data: {
      communauteId: d.communauteId,
      salleId: d.salleId,
      demandeurId: user.id,
      debut: d.debut,
      fin: d.fin,
      montageDebut: d.montageDebut,
      titre: d.titre,
      format: d.format,
      themes: d.themes,
      description: d.description,
      capacite: d.capacite,
      besoins: d.besoins || null,
    },
    select: { id: true, numero: true },
  });
  revalidatePath("/communaute");
  await notifierNouvelleDemande(demande.id);
  redirect(`/communaute/demandes/${demande.numero}`);
}

const schemaNumero = z.object({ numero: z.coerce.number().int().positive() });

async function demandeDuResponsable(userId: string, numero: number) {
  return db.demandeSalle.findFirst({
    where: { numero, communaute: { responsables: { some: { userId } } } },
    select: { id: true, statut: true, contreDebut: true, contreFin: true },
  });
}

// Le responsable accepte le créneau proposé par l'IFT : la salle est réservée et l'événement publié.
export async function accepterContreProposition(formData: FormData) {
  const { user } = await exigerRole("responsable", "admin_ift");
  const { numero } = schemaNumero.parse(Object.fromEntries(formData));
  const d = await demandeDuResponsable(user.id, numero);
  if (!d || d.statut !== "contre_proposition" || !d.contreDebut || !d.contreFin) return;
  const res = await validerEtPublier(d.id, null, { debut: d.contreDebut, fin: d.contreFin });
  if (!res.ok) {
    // Le créneau proposé a été pris entre-temps : on revient à l'IFT.
    await db.demandeSalle.update({ where: { id: d.id }, data: { statut: "en_attente", motif: `${res.message} L'IFT va réexaminer la demande.` } });
  } else {
    synchroniserApres();
    updateTag(TAG_EVENEMENTS);
  }
  revalidatePath(`/communaute/demandes/${numero}`);
}

// Le responsable refuse le créneau proposé, ou annule une demande pas encore validée.
export async function annulerDemande(formData: FormData) {
  const { user } = await exigerRole("responsable", "admin_ift");
  const { numero } = schemaNumero.parse(Object.fromEntries(formData));
  const d = await demandeDuResponsable(user.id, numero);
  if (!d || !["en_attente", "contre_proposition"].includes(d.statut)) return;
  await db.demandeSalle.update({ where: { id: d.id }, data: { statut: "annulee" } });
  revalidatePath(`/communaute/demandes/${numero}`);
}

// Annuler un événement publié (responsable de la communauté).
export async function annulerEvenement(formData: FormData) {
  const { user } = await exigerRole("responsable", "admin_ift");
  const { numero } = schemaNumero.parse(Object.fromEntries(formData));
  const d = await demandeDuResponsable(user.id, numero);
  if (!d) return;
  const slug = await annulerEvenementPublie(d.id);
  if (slug) {
    await notifierAnnulationParSlug(slug, false);
    synchroniserApres();
    updateTag(TAG_EVENEMENTS);
    updateTag(tagEvenement(slug));
  }
  revalidatePath(`/communaute/demandes/${numero}`);
}
