"use server";

import { revalidatePath, revalidateTag, updateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { PHOTOS_MAX, TYPES_MEDIA } from "@/lib/apres";
import { jourLong, tagEvenement, TAG_EVENEMENTS } from "@/lib/evenements";
import { decrirePhoto, redigerCompteRendu } from "@/lib/ia/redaction";
import { enregistrerPublic, supprimerFichier } from "@/lib/fichiers";
import { IMAGES, TAILLE_MAX_IMAGE } from "@/lib/fichiers-regles";
import { exigerRole } from "@/lib/session";
import { synchroniserApres } from "@/lib/notion/sync";
import { DELAI_EMARGEMENT_JOURS, emargementOuvert, enregistrerEmargement, lireEmargement } from "@/lib/emargement";
import { depasse, MINUTE } from "@/lib/limite";
import { iaActive } from "@/lib/ia/gemini";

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
  if (photo.size > 3.8 * 1024 * 1024) return { ok: false, message: "Photo trop lourde (4 Mo au maximum)." };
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

// ---------- Compte rendu rédigé par l'IA (notes et/ou mémo vocal) ----------

export type ResultatRedaction = { ok: true; texte: string } | { ok: false; message: string };

const AUDIO = ["audio/webm", "audio/ogg", "audio/mpeg", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/wav", "audio/x-wav", "audio/3gpp", "audio/amr"];

export async function redigerCompteRenduIA(formData: FormData): Promise<ResultatRedaction> {
  const g = await evenementGere(String(formData.get("evenementId") ?? ""));
  if (!g) return { ok: false, message: "Action impossible sur cet événement." };
  if (await depasse(`compte-rendu-ia:${g.userId}`, 15, 60 * MINUTE)) return { ok: false, message: "Trop de rédactions en une heure. Réessaie plus tard." };
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 6000);
  const fichier = formData.get("audio");
  let audio: { mime: string; donnees: ArrayBuffer } | undefined;
  if (fichier instanceof File && fichier.size > 0) {
    const mime = fichier.type.split(";")[0];
    if (!AUDIO.includes(mime)) return { ok: false, message: "Format audio non reconnu (webm, ogg, mp3, m4a, wav)." };
    if (fichier.size > 3.8 * 1024 * 1024) return { ok: false, message: "Mémo trop long (4 Mo au maximum, environ 10 minutes)." };
    audio = { mime: mime === "audio/x-m4a" ? "audio/mp4" : mime, donnees: await fichier.arrayBuffer() };
  }
  if (!audio && notes.length < 30) return { ok: false, message: "Écris quelques notes (30 caractères au moins) ou joins un mémo vocal." };
  const ev = await db.evenement.findUnique({
    where: { id: g.ev.id },
    select: { titre: true, debut: true, format: true, description: true, communaute: { select: { nom: true } }, bilan: true, _count: { select: { presences: true } } },
  });
  if (!ev) return { ok: false, message: "Événement introuvable." };
  const bilan = ev.bilan ? [ev.bilan.pointsForts, ev.bilan.difficultes].filter(Boolean).join(" ") : null;
  const texte = await redigerCompteRendu(
    { titre: ev.titre, date: jourLong(ev.debut), communaute: ev.communaute.nom, format: ev.format, description: ev.description, presents: ev._count.presences, bilan },
    notes,
    audio,
  );
  if (!texte) return { ok: false, message: "L'IA n'a pas pu rédiger le compte rendu pour le moment. Réessaie ou écris-le à la main." };
  return { ok: true, texte };
}

// ---------- Photos hébergées (réduites dans le navigateur, décrites par l'IA pour les lecteurs d'écran) ----------

export type ResultatPhoto = { ok: true } | { ok: false; message: string };

export async function ajouterPhoto(formData: FormData): Promise<ResultatPhoto> {
  const g = await evenementGere(String(formData.get("evenementId") ?? ""));
  if (!g) return { ok: false, message: "Action impossible sur cet événement." };
  if (await depasse(`photos:${g.userId}`, 120, 60 * MINUTE)) return { ok: false, message: "Trop de photos en une heure. Réessaie plus tard." };
  const photo = formData.get("photo");
  if (!(photo instanceof File) || photo.size === 0) return { ok: false, message: "Photo manquante." };
  const ext = IMAGES[photo.type as keyof typeof IMAGES];
  if (!ext) return { ok: false, message: "Format non reconnu : JPG, PNG ou WebP." };
  if (photo.size > TAILLE_MAX_IMAGE) return { ok: false, message: "Photo trop lourde (3 Mo au maximum)." };
  const deja = await db.photo.count({ where: { evenementId: g.ev.id } });
  if (deja >= PHOTOS_MAX) return { ok: false, message: `${PHOTOS_MAX} photos au maximum par événement.` };
  const dimension = (cle: string) => {
    const n = Number(formData.get(cle));
    return Number.isInteger(n) && n > 0 && n < 10000 ? n : null;
  };
  const r = await enregistrerPublic("photos", photo, ext);
  if (!r.ok) return r;
  const creee = await db.photo.create({
    data: { evenementId: g.ev.id, url: r.url, largeur: dimension("largeur"), hauteur: dimension("hauteur"), ordre: deja },
    select: { id: true },
  });
  rafraichir(g.ev.slug);
  if (iaActive) {
    const donnees = await photo.arrayBuffer();
    const titre = (await db.evenement.findUnique({ where: { id: g.ev.id }, select: { titre: true } }))?.titre ?? "";
    after(async () => {
      try {
        const description = await decrirePhoto(titre, { mime: photo.type, donnees });
        if (description) {
          await db.photo.updateMany({ where: { id: creee.id, description: null }, data: { description } });
          revalidateTag(tagEvenement(g.ev.slug), { expire: 0 });
        }
      } catch (e) {
        console.error("Description de photo :", e);
      }
    });
  }
  return { ok: true };
}

export async function decrirePhotoManuel(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const p = await db.photo.findUnique({ where: { id }, select: { evenementId: true } });
  if (!p) return;
  const g = await evenementGere(p.evenementId);
  if (!g) return;
  const description = String(formData.get("description") ?? "").trim().slice(0, 200) || null;
  await db.photo.updateMany({ where: { id }, data: { description, ...(!description && { consentementGalerie: false }) } });
  rafraichir(g.ev.slug);
}

export async function publierPhotoEnGalerie(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const p = await db.photo.findUnique({ where: { id }, select: { evenementId: true } });
  if (!p) return;
  const g = await evenementGere(p.evenementId);
  if (!g) return;
  const consentementGalerie = formData.get("accord") === "on";
  await db.photo.updateMany({
    where: { id, ...(consentementGalerie && { description: { not: null } }) },
    data: { consentementGalerie },
  });
  rafraichir(g.ev.slug);
}

export async function supprimerPhoto(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const p = await db.photo.findUnique({ where: { id }, select: { evenementId: true, url: true } });
  if (!p) return;
  const g = await evenementGere(p.evenementId);
  if (!g) return;
  await db.photo.delete({ where: { id } });
  await supprimerFichier(p.url);
  rafraichir(g.ev.slug);
}
