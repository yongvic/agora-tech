"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { estDemo } from "@/lib/demo";
import { tagEvenement } from "@/lib/evenements";
import { demanderConsentementIntervenant } from "@/lib/canaux/notifications";
import { nouveauJeton, slugIntervenantLibre, TAG_INTERVENANTS, tagIntervenant } from "@/lib/intervenants";
import { extraireLiens, schemaIntervenant } from "@/lib/intervenants-regles";
import { depasse, MINUTE } from "@/lib/limite";
import { exigerRole } from "@/lib/session";
import { origineSite } from "@/lib/site";

export type EtatIntervenant = { ok?: boolean; message?: string; erreurs?: Record<string, string>; lienDemo?: string };

// Communautés gérées par la personne (toutes pour l'IFT).
async function gestion() {
  const { user, role } = await exigerRole("responsable", "admin_ift");
  const admin = role === "admin_ift";
  const filtre = admin ? {} : { communaute: { responsables: { some: { userId: user.id } } } };
  return { user, admin, filtre };
}

async function envoyerAccord(i: { id: string; nom: string; email: string }, demandeur: string) {
  const { jeton, empreinte } = nouveauJeton();
  await db.intervenant.update({ where: { id: i.id }, data: { jetonConsentement: empreinte } });
  const envoye = await demanderConsentementIntervenant(i, jeton, demandeur);
  // Démo : aucun email ne part, le lien est montré pour que l'on puisse jouer le rôle de l'intervenant.
  return { envoye, lienDemo: estDemo ? `${origineSite()}/intervenants/accord/${jeton}` : undefined };
}

export async function creerIntervenant(_e: EtatIntervenant, formData: FormData): Promise<EtatIntervenant> {
  const { user, admin } = await gestion();
  if (await depasse(`intervenant:${user.id}`, 20, 60 * MINUTE)) return { message: "Trop de fiches en une heure. Réessaie plus tard." };
  const r = schemaIntervenant.safeParse(Object.fromEntries(formData));
  if (!r.success) {
    const erreurs: Record<string, string> = {};
    for (const issue of r.error.issues as z.core.$ZodIssue[]) erreurs[String(issue.path[0])] ??= issue.message;
    return { erreurs };
  }
  const d = r.data;
  let communaute: { id: string; nom: string } | null = null;
  if (d.communauteId) {
    communaute = await db.communaute.findFirst({
      where: { id: d.communauteId, ...(admin ? {} : { responsables: { some: { userId: user.id } } }) },
      select: { id: true, nom: true },
    });
    if (!communaute) return { message: "Communauté introuvable." };
  } else if (!admin) return { message: "Choisis ta communauté." };
  const existante = await db.intervenant.findFirst({ where: { email: d.email }, select: { statut: true } });
  if (existante) {
    // Un refus ou un retrait est définitif : seule la personne peut changer d'avis, avec son propre lien.
    return {
      erreurs: {
        email:
          existante.statut === "refuse" || existante.statut === "retire"
            ? "Cette personne a refusé ou retiré sa fiche : elle ne peut pas être relancée."
            : "Cette personne a déjà une fiche (publiée ou en attente de son accord).",
      },
    };
  }
  const i = await db.intervenant.create({
    data: { slug: await slugIntervenantLibre(d.nom), nom: d.nom, fonction: d.fonction, bio: d.bio, sujets: d.sujets, liens: extraireLiens(d), email: d.email, communauteId: communaute?.id ?? null, creePar: user.id },
    select: { id: true, nom: true, email: true },
  });
  const { envoye, lienDemo } = await envoyerAccord(i, communaute?.nom ?? "L'Institut français du Togo");
  revalidatePath("/communaute/intervenants");
  return {
    ok: true,
    lienDemo,
    message: envoye ? `Fiche créée. ${i.nom} a reçu un email pour donner son accord.` : "Fiche créée, mais l'email n'a pas pu partir : renvoie la demande plus tard.",
  };
}

export async function renvoyerAccord(formData: FormData) {
  const { user, filtre } = await gestion();
  if (await depasse(`intervenant-relance:${user.id}`, 20, 60 * MINUTE)) return;
  const i = await db.intervenant.findFirst({
    where: { id: String(formData.get("id") ?? ""), statut: "en_attente", ...filtre },
    select: { id: true, nom: true, email: true, communaute: { select: { nom: true } } },
  });
  if (!i) return;
  await envoyerAccord(i, i.communaute?.nom ?? "L'Institut français du Togo");
  revalidatePath("/communaute/intervenants");
}

// Une fiche refusée ou retirée n'est pas effacée : elle garde la trace du refus (pas de relance possible).
export async function supprimerIntervenant(formData: FormData) {
  const { filtre } = await gestion();
  const i = await db.intervenant.findFirst({ where: { id: String(formData.get("id") ?? ""), statut: { in: ["en_attente", "public"] }, ...filtre }, select: { id: true, slug: true } });
  if (!i) return;
  await db.intervenant.delete({ where: { id: i.id } });
  updateTag(TAG_INTERVENANTS);
  updateTag(tagIntervenant(i.slug));
  revalidatePath("/communaute/intervenants");
}

// Associer (ou retirer) un intervenant à un événement de la communauté.
export async function lierEvenement(formData: FormData) {
  const { user, admin, filtre } = await gestion();
  const i = await db.intervenant.findFirst({ where: { id: String(formData.get("id") ?? ""), ...filtre }, select: { id: true, slug: true } });
  const evenementId = String(formData.get("evenementId") ?? "");
  if (!i || !evenementId) return;
  const ev = await db.evenement.findFirst({
    where: { id: evenementId, statut: "publie", ...(admin ? {} : { communaute: { responsables: { some: { userId: user.id } } } }) },
    select: { id: true, slug: true },
  });
  if (!ev) return;
  const cle = { evenementId_intervenantId: { evenementId: ev.id, intervenantId: i.id } };
  if (formData.get("retirer") === "oui") await db.evenementIntervenant.deleteMany({ where: { evenementId: ev.id, intervenantId: i.id } });
  else await db.evenementIntervenant.upsert({ where: cle, create: { evenementId: ev.id, intervenantId: i.id }, update: {} });
  updateTag(TAG_INTERVENANTS);
  updateTag(tagIntervenant(i.slug));
  updateTag(tagEvenement(ev.slug));
  revalidatePath("/communaute/intervenants");
}
