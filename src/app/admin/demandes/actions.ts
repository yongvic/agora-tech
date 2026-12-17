"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { annulerEvenementPublie, changerStatutDemande, MESSAGE_DEJA_TRAITEE, validerEtPublier } from "@/lib/demandes";
import { conflitsSalle, lireDateLocale, tagEvenement, TAG_EVENEMENTS } from "@/lib/evenements";
import { exigerRole } from "@/lib/session";
import { synchroniserApres } from "@/lib/notion/sync";
import { notifierAnnulationParSlug, notifierDecisionDemande, notifierSuiveurs } from "@/lib/canaux/notifications";

export type EtatDecision = { ok?: boolean; message?: string };

function rafraichir(numero?: number) {
  revalidatePath("/admin/demandes");
  if (numero) revalidatePath(`/admin/demandes/${numero}`);
}

const schemaId = z.object({ id: z.string().min(1) });

// Valider et publier une demande (A-02).
export async function validerDemande(_e: EtatDecision, formData: FormData): Promise<EtatDecision> {
  const { user } = await exigerRole("admin_ift");
  const { id } = schemaId.parse(Object.fromEntries(formData));
  const d = await db.demandeSalle.findUnique({ where: { id }, select: { numero: true } });
  if (!d) return { message: "Demande introuvable." };
  const res = await validerEtPublier(id, user.id, { statutsAttendus: ["en_attente"] });
  if (!res.ok) {
    rafraichir(d.numero);
    return { message: res.dejaTraitee ? res.message : `${res.message} Proposez un autre créneau.` };
  }
  await notifierDecisionDemande(id, "validee");
  await notifierSuiveurs(res.slug);
  synchroniserApres();
  updateTag(TAG_EVENEMENTS);
  rafraichir(d.numero);
  return { ok: true };
}

// Valider en une fois plusieurs demandes sans conflit (ajout série 10).
export async function validerGroupe(formData: FormData) {
  const { user } = await exigerRole("admin_ift");
  const ids = formData.getAll("ids").map(String).filter(Boolean);
  let valides = 0;
  for (const id of ids) {
    // Une demande en conflit (ou déjà traitée) est laissée telle quelle ; le bilan le dit.
    const res = await validerEtPublier(id, user.id, { statutsAttendus: ["en_attente"] });
    if (res.ok) {
      await notifierDecisionDemande(id, "validee");
      await notifierSuiveurs(res.slug);
      valides++;
    }
  }
  synchroniserApres();
  updateTag(TAG_EVENEMENTS);
  rafraichir();
  redirect(`/admin/demandes?valides=${valides}&restees=${ids.length - valides}`);
}

const schemaRefus = z.object({ id: z.string().min(1), motif: z.string().trim().min(3, "Indiquez un motif.").max(500) });

export async function refuserDemande(_e: EtatDecision, formData: FormData): Promise<EtatDecision> {
  const { user } = await exigerRole("admin_ift");
  const r = schemaRefus.safeParse(Object.fromEntries(formData));
  if (!r.success) return { message: r.error.issues[0]?.message };
  const d = await db.demandeSalle.findUnique({ where: { id: r.data.id }, select: { numero: true } });
  if (!d) return { message: "Demande introuvable." };
  const fait = await changerStatutDemande(r.data.id, ["en_attente"], { statut: "refusee", motif: r.data.motif, traiteePar: user.id, traiteeLe: new Date() });
  rafraichir(d.numero);
  if (!fait) return { message: MESSAGE_DEJA_TRAITEE };
  await notifierDecisionDemande(r.data.id, "refusee");
  return { ok: true };
}

const schemaCreneau = z.object({ id: z.string().min(1), debut: z.string(), fin: z.string(), message: z.string().trim().max(500).optional() });

// Proposer un autre créneau : le responsable accepte (publication) ou refuse.
export async function proposerCreneau(_e: EtatDecision, formData: FormData): Promise<EtatDecision> {
  const { user } = await exigerRole("admin_ift");
  const r = schemaCreneau.safeParse(Object.fromEntries(formData));
  if (!r.success) return { message: "Données invalides." };
  const debut = lireDateLocale(r.data.debut);
  const fin = lireDateLocale(r.data.fin);
  if (!debut || !fin || fin <= debut) return { message: "Créneau invalide : la fin doit être après le début." };
  if (debut.getTime() < Date.now()) return { message: "Le créneau proposé est déjà passé." };
  if (fin.getTime() - debut.getTime() > 14 * 3600_000) return { message: "14 heures maximum par créneau." };
  const d = await db.demandeSalle.findUnique({ where: { id: r.data.id }, select: { numero: true, salleId: true, debut: true, montageDebut: true } });
  if (!d) return { message: "Demande introuvable." };
  // Le montage demandé suit le créneau proposé (même avance) : il doit lui aussi trouver la salle libre.
  const montage = d.montageDebut ? new Date(debut.getTime() - (d.debut.getTime() - d.montageDebut.getTime())) : debut;
  if ((await conflitsSalle(d.salleId, montage, fin, r.data.id)).length > 0) return { message: "Ce créneau est lui aussi déjà réservé." };
  const fait = await changerStatutDemande(r.data.id, ["en_attente"], {
    statut: "contre_proposition",
    contreDebut: debut,
    contreFin: fin,
    motif: r.data.message || null,
    traiteePar: user.id,
    traiteeLe: new Date(),
  });
  rafraichir(d.numero);
  if (!fait) return { message: MESSAGE_DEJA_TRAITEE };
  await notifierDecisionDemande(r.data.id, "contre_proposition");
  return { ok: true };
}

// Annuler un événement publié (admin). Après le début, le motif est obligatoire.
export async function annulerEvenementAdmin(_e: EtatDecision, formData: FormData): Promise<EtatDecision> {
  await exigerRole("admin_ift");
  const r = z.object({ id: z.string().min(1), motif: z.string().trim().max(500).optional() }).safeParse(Object.fromEntries(formData));
  if (!r.success) return { message: "Données invalides (motif : 500 caractères maximum)." };
  const res = await annulerEvenementPublie(r.data.id, { admin: true, motif: r.data.motif });
  if (!res.ok) return { message: res.message };
  await notifierAnnulationParSlug(res.slug, true);
  synchroniserApres();
  updateTag(TAG_EVENEMENTS);
  updateTag(tagEvenement(res.slug));
  rafraichir();
  return { ok: true };
}
