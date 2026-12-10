"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { lireJour, schemaConvention, schemaEngagement } from "@/lib/conventions";
import { exigerRole } from "@/lib/session";
import { synchroniserApres } from "@/lib/notion/sync";

export type EtatConvention = { erreurs?: Record<string, string>; message?: string };

const MAX_ENGAGEMENTS = 20;

function erreursDe(issues: { path: PropertyKey[]; message: string }[], prefixe = "") {
  const e: Record<string, string> = {};
  for (const i of issues) e[prefixe + String(i.path[0])] ??= i.message;
  return e;
}

// Les engagements arrivent en lignes numérotées (partie_0, description_0...). Les lignes vides sont ignorées.
function lireEngagements(formData: FormData) {
  const lignes: { k: number; partie: string; description: string; indicateur: string; cible: string }[] = [];
  for (let k = 0; k < MAX_ENGAGEMENTS; k++) {
    if (!formData.has(`partie_${k}`)) continue;
    const description = String(formData.get(`description_${k}`) ?? "").trim();
    const indicateur = String(formData.get(`indicateur_${k}`) ?? "");
    const cible = String(formData.get(`cible_${k}`) ?? "").trim();
    // Ligne entièrement vide : ignorée. Une ligne avec indicateur ou cible doit avoir une description.
    if (!description && !indicateur && !cible) continue;
    lignes.push({
      k,
      partie: String(formData.get(`partie_${k}`)),
      description,
      indicateur,
      cible,
    });
  }
  return lignes;
}

export async function creerConvention(_e: EtatConvention, formData: FormData): Promise<EtatConvention> {
  const { user } = await exigerRole("admin_ift");
  const champs = Object.fromEntries(["communauteId", "objet", "dateSignature", "dateEffet", "dateEcheance", "statut", "notes"].map((k) => [k, String(formData.get(k) ?? "")]));
  const r = schemaConvention.safeParse(champs);
  const erreurs: Record<string, string> = r.success ? {} : erreursDe(r.error.issues);
  const engagements = lireEngagements(formData).map((l) => {
    const e = schemaEngagement.safeParse(l);
    // Les erreurs gardent le numéro de ligne du formulaire, pour s'afficher sous la bonne ligne.
    if (!e.success) Object.assign(erreurs, erreursDe(e.error.issues, `engagement_${l.k}_`));
    return e.success ? e.data : null;
  });
  if (!r.success || Object.keys(erreurs).length) return { erreurs, message: "Vérifie les champs signalés." };

  const communaute = await db.communaute.findUnique({ where: { id: r.data.communauteId }, select: { statut: true } });
  if (!communaute || communaute.statut === "candidature" || communaute.statut === "refusee") {
    return { erreurs: { communauteId: "Cette communauté n'est pas validée." } };
  }
  const c = await db.convention.create({
    data: {
      communauteId: r.data.communauteId,
      objet: r.data.objet,
      dateSignature: r.data.dateSignature ? lireJour(r.data.dateSignature) : null,
      dateEffet: lireJour(r.data.dateEffet)!,
      dateEcheance: lireJour(r.data.dateEcheance)!,
      statut: r.data.statut,
      notes: r.data.notes || null,
      creePar: user.id,
      engagements: {
        create: engagements.flatMap((e, ordre) =>
          e ? [{ partie: e.partie, description: e.description, indicateur: e.indicateur || null, cible: e.indicateur ? Number(e.cible.replace(",", ".")) : null, ordre }] : [],
        ),
      },
    },
    select: { numero: true },
  });
  synchroniserApres();
  revalidatePath("/admin/conventions");
  redirect(`/admin/conventions/${c.numero}`);
}

async function conventionDe(formData: FormData) {
  const numero = Number(formData.get("numero"));
  if (!Number.isInteger(numero)) return null;
  return db.convention.findUnique({ where: { numero }, select: { id: true, numero: true, statut: true, dateEffet: true, dateEcheance: true } });
}

export async function changerStatutConvention(formData: FormData) {
  await exigerRole("admin_ift");
  const c = await conventionDe(formData);
  const cible = String(formData.get("statut"));
  if (!c || (cible !== "active" && cible !== "resiliee")) return;
  // Brouillon → active ; active → résiliée. Une convention résiliée ne revient pas.
  if ((cible === "active" && c.statut !== "brouillon") || (cible === "resiliee" && c.statut !== "active")) return;
  await db.convention.update({ where: { id: c.id }, data: { statut: cible } });
  synchroniserApres();
  revalidatePath(`/admin/conventions/${c.numero}`);
  revalidatePath("/admin/conventions");
}

export async function prolongerConvention(_e: EtatConvention, formData: FormData): Promise<EtatConvention> {
  await exigerRole("admin_ift");
  const c = await conventionDe(formData);
  if (!c || c.statut === "resiliee") return { message: "Convention introuvable ou résiliée." };
  const echeance = lireJour(String(formData.get("dateEcheance") ?? ""));
  if (!echeance) return { erreurs: { dateEcheance: "Date invalide." } };
  if (echeance <= c.dateEcheance) return { erreurs: { dateEcheance: "La nouvelle échéance doit suivre l'actuelle." } };
  await db.convention.update({ where: { id: c.id }, data: { dateEcheance: echeance } });
  synchroniserApres();
  revalidatePath(`/admin/conventions/${c.numero}`);
  revalidatePath("/admin/conventions");
  return { message: "Échéance prolongée." };
}
