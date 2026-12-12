"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { TYPES_MEDIA } from "@/lib/apres";
import { tagEvenement, TAG_EVENEMENTS } from "@/lib/evenements";
import { exigerRole } from "@/lib/session";
import { synchroniserApres } from "@/lib/notion/sync";
import { DELAI_EMARGEMENT_JOURS, emargementOuvert, enregistrerEmargement, lireEmargement } from "@/lib/emargement";
import { depasse, MINUTE } from "@/lib/limite";

export type EtatApres = { ok?: boolean; message?: string };

// Le responsable de la communauté organisatrice (ou l'admin IFT), une fois l'événement commencé.
async function evenementGere(evenementId: string) {
  const { user, role } = await exigerRole("responsable", "admin_ift");
  const ev = await db.evenement.findFirst({
    where: role === "admin_ift" ? { id: evenementId } : { id: evenementId, communaute: { responsables: { some: { userId: user.id } } } },
    select: { id: true, slug: true, debut: true, statut: true },
  });
  if (!ev || ev.statut !== "publie" || ev.debut.getTime() > Date.now()) return null;
  return { ev, userId: user.id };
}

function rafraichir(slug: string) {
  synchroniserApres();
  updateTag(TAG_EVENEMENTS);
  updateTag(tagEvenement(slug));
  revalidatePath(`/communaute/apres/${slug}`);
}

const texte = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);

const schemaBilan = z.object({ evenementId: z.string().min(1), pointsForts: texte(2000), difficultes: texte(2000), besoins: texte(2000) });

export async function enregistrerBilan(_e: EtatApres, formData: FormData): Promise<EtatApres> {
  const r = schemaBilan.safeParse(Object.fromEntries(formData));
  if (!r.success) return { message: "2 000 caractères maximum par champ." };
  const g = await evenementGere(r.data.evenementId);
  if (!g) return { message: "Action impossible sur cet événement." };
  const { evenementId, ...donnees } = r.data;
  await db.bilan.upsert({ where: { evenementId }, create: { evenementId, ...donnees, remplitPar: g.userId }, update: { ...donnees, remplitPar: g.userId } });
  revalidatePath(`/communaute/apres/${g.ev.slug}`);
  return { ok: true };
}

const schemaCR = z.object({
  evenementId: z.string().min(1),
  contenu: z.string().trim().min(50, "Le compte rendu fait au moins 50 caractères.").max(10000),
  publier: z.enum(["oui", "non"]),
});

export async function enregistrerCompteRendu(_e: EtatApres, formData: FormData): Promise<EtatApres> {
  const r = schemaCR.safeParse(Object.fromEntries(formData));
  if (!r.success) return { message: r.error.issues[0]?.message };
  const g = await evenementGere(r.data.evenementId);
  if (!g) return { message: "Action impossible sur cet événement." };
  const publie = r.data.publier === "oui";
  await db.compteRendu.upsert({
    where: { evenementId: r.data.evenementId },
    create: { evenementId: r.data.evenementId, contenu: r.data.contenu, publie, publieLe: publie ? new Date() : null },
    update: { contenu: r.data.contenu, publie, ...(publie ? { publieLe: new Date() } : {}) },
  });
  rafraichir(g.ev.slug);
  return { ok: true };
}

const schemaMedia = z.object({
  evenementId: z.string().min(1),
  type: z.enum(Object.keys(TYPES_MEDIA) as [string, ...string[]]),
  titre: z.string().trim().min(2, "Donne un titre au lien.").max(120),
  url: z.url({ protocol: /^https$/, error: "Lien invalide (doit commencer par https://)." }),
});

export async function ajouterMedia(_e: EtatApres, formData: FormData): Promise<EtatApres> {
  const r = schemaMedia.safeParse(Object.fromEntries(formData));
  if (!r.success) return { message: r.error.issues[0]?.message };
  const g = await evenementGere(r.data.evenementId);
  if (!g) return { message: "Action impossible sur cet événement." };
  if ((await db.media.count({ where: { evenementId: r.data.evenementId } })) >= 30) return { message: "30 liens maximum par événement." };
  await db.media.create({ data: r.data });
  rafraichir(g.ev.slug);
  return { ok: true };
}

export async function supprimerMedia(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const media = await db.media.findUnique({ where: { id }, select: { evenementId: true } });
  if (!media) return;
  const g = await evenementGere(media.evenementId);
  if (!g) return;
  await db.media.delete({ where: { id } });
  rafraichir(g.ev.slug);
}

// ---------- Feuille d'émargement papier (photo lue par l'IA) ----------

export type ResultatEmargement =
  | { ok: true; lignes: { nom: string; userId: string | null; compte: string | null; certitude: "forte" | "nom" | null }[] }
  | { ok: false; message: string };

async function evenementEmargement(evenementId: string) {
  const { user, role } = await exigerRole("responsable", "admin_ift");
  const ev = await db.evenement.findFirst({
    where: role === "admin_ift" ? { id: evenementId } : { id: evenementId, communaute: { responsables: { some: { userId: user.id } } } },
    select: { id: true, slug: true, debut: true, fin: true, statut: true },
  });
  if (!ev || ev.statut !== "publie" || !emargementOuvert(ev)) return null;
  return { ev, userId: user.id };
}

export async function analyserEmargement(formData: FormData): Promise<ResultatEmargement> {
  const g = await evenementEmargement(String(formData.get("evenementId") ?? ""));
  if (!g) return { ok: false, message: `La feuille peut être envoyée du début de l'événement jusqu'à ${DELAI_EMARGEMENT_JOURS} jours après.` };
  if (await depasse(`emargement:${g.userId}`, 10, 60 * MINUTE)) return { ok: false, message: "Trop de feuilles envoyées en une heure. Réessaie plus tard." };
  const photo = formData.get("photo");
  if (!(photo instanceof File) || !["image/jpeg", "image/png", "image/webp"].includes(photo.type)) return { ok: false, message: "Envoie une photo JPG, PNG ou WebP." };
  if (photo.size > 6 * 1024 * 1024) return { ok: false, message: "Photo trop lourde (6 Mo au maximum)." };
  // La photo n'est pas conservée : elle contient des noms et des signatures.
  const r = await lireEmargement(g.ev.id, await photo.arrayBuffer(), photo.type);
  if (!r.ok) return r;
  return {
    ok: true,
    lignes: r.rapprochements.map((x) => ({ nom: x.ligne.nom, userId: x.inscrit?.userId ?? null, compte: x.inscrit?.nom ?? null, certitude: x.certitude })),
  };
}

export async function confirmerEmargement(_e: EtatApres, formData: FormData): Promise<EtatApres> {
  const g = await evenementEmargement(String(formData.get("evenementId") ?? ""));
  if (!g) return { message: "Action impossible sur cet événement." };
  const n = await enregistrerEmargement(g.ev, g.userId, formData.getAll("userId").map(String));
  if (n === 0) return { message: "Aucune présence ajoutée : coche au moins une personne retrouvée." };
  rafraichir(g.ev.slug);
  return { ok: true, message: `${n} présence${n > 1 ? "s" : ""} ajoutée${n > 1 ? "s" : ""}.` };
}
