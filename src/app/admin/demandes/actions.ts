"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { annulerEvenementPublie, validerEtPublier } from "@/lib/demandes";
import { conflitsSalle, lireDateLocale, tagEvenement, TAG_EVENEMENTS } from "@/lib/evenements";
import { exigerRole } from "@/lib/session";
import { synchroniserApres } from "@/lib/notion/sync";
import { notifierAnnulationParSlug, notifierDecisionDemande } from "@/lib/canaux/notifications";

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
  const d = await db.demandeSalle.findUnique({ where: { id }, select: { statut: true, numero: true } });
  if (!d || d.statut !== "en_attente") return { message: "Cette demande n'est plus en attente." };
  const res = await validerEtPublier(id, user.id);
  if (!res.ok) return { message: `${res.message} Proposez un autre créneau.` };
  await notifierDecisionDemande(id, "validee");
  synchroniserApres();
  updateTag(TAG_EVENEMENTS);
  rafraichir(d.numero);
  return { ok: true };
}

// Valider en une fois plusieurs demandes sans conflit (ajout série 10).
export async function validerGroupe(formData: FormData) {
  const { user } = await exigerRole("admin_ift");
  const ids = formData.getAll("ids").map(String).filter(Boolean);
  for (const id of ids) {
    const d = await db.demandeSalle.findUnique({ where: { id }, select: { statut: true } });
    // Une demande en conflit (ou déjà traitée) est simplement laissée en attente.
    if (d?.statut === "en_attente" && (await validerEtPublier(id, user.id)).ok) await notifierDecisionDemande(id, "validee");
  }
  synchroniserApres();
  updateTag(TAG_EVENEMENTS);
  rafraichir();
}

const schemaRefus = z.object({ id: z.string().min(1), motif: z.string().trim().min(3, "Indiquez un motif.").max(500) });

export async function refuserDemande(_e: EtatDecision, formData: FormData): Promise<EtatDecision> {
  const { user } = await exigerRole("admin_ift");
  const r = schemaRefus.safeParse(Object.fromEntries(formData));
  if (!r.success) return { message: r.error.issues[0]?.message };
  const d = await db.demandeSalle.findUnique({ where: { id: r.data.id }, select: { statut: true, numero: true } });
  if (!d || d.statut !== "en_attente") return { message: "Cette demande n'est plus en attente." };
  await db.demandeSalle.update({
    where: { id: r.data.id },
    data: { statut: "refusee", motif: r.data.motif, traiteePar: user.id, traiteeLe: new Date() },
  });
  await notifierDecisionDemande(r.data.id, "refusee");
  rafraichir(d.numero);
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
  const d = await db.demandeSalle.findUnique({ where: { id: r.data.id }, select: { statut: true, numero: true, salleId: true } });
  if (!d || d.statut !== "en_attente") return { message: "Cette demande n'est plus en attente." };
  if ((await conflitsSalle(d.salleId, debut, fin, r.data.id)).length > 0) return { message: "Ce créneau est lui aussi déjà réservé." };
  await db.demandeSalle.update({
    where: { id: r.data.id },
    data: { statut: "contre_proposition", contreDebut: debut, contreFin: fin, motif: r.data.message || null, traiteePar: user.id, traiteeLe: new Date() },
  });
  await notifierDecisionDemande(r.data.id, "contre_proposition");
  rafraichir(d.numero);
  return { ok: true };
}

// Annuler un événement publié (admin).
export async function annulerEvenementAdmin(formData: FormData) {
  await exigerRole("admin_ift");
  const { id } = schemaId.parse(Object.fromEntries(formData));
  const slug = await annulerEvenementPublie(id);
  if (slug) {
    await notifierAnnulationParSlug(slug, true);
    synchroniserApres();
    updateTag(TAG_EVENEMENTS);
    updateTag(tagEvenement(slug));
  }
  rafraichir();
}
