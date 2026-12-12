"use server";

import { revalidatePath, updateTag } from "next/cache";
import { db } from "@/lib/db";
import { tagEvenement, TAG_EVENEMENTS } from "@/lib/evenements";
import { tagCommunaute, TAG_COMMUNAUTES } from "@/lib/communautes";
import { traduireEnAnglais } from "@/lib/ia/redaction";
import { depasse, MINUTE } from "@/lib/limite";
import { exigerRole } from "@/lib/session";

// Version anglaise des textes publics (série 16) : l'IA propose, le responsable relit et enregistre.
export type CibleTraduction = "communaute" | "evenement" | "compte_rendu";
export type ResultatTraduction = { ok: true; titre?: string; texte: string } | { ok: false; message: string };
export type EtatTraduction = { ok?: boolean; message?: string };

const estCible = (v: unknown): v is CibleTraduction => v === "communaute" || v === "evenement" || v === "compte_rendu";

// Texte source et droit d'écriture : responsable de la communauté concernée, ou admin IFT.
async function source(cible: CibleTraduction, id: string) {
  const { user, role } = await exigerRole("responsable", "admin_ift");
  const gere = role === "admin_ift" ? {} : { responsables: { some: { userId: user.id } } };
  if (cible === "communaute") {
    const c = await db.communaute.findFirst({ where: { id, ...gere }, select: { slug: true, description: true } });
    return c && { userId: user.id, texte: c.description, communaute: c.slug, chemin: `/communautes/${c.slug}` };
  }
  const e = await db.evenement.findFirst({
    where: { id, communaute: gere },
    select: { slug: true, titre: true, description: true, compteRendu: { select: { contenu: true } } },
  });
  if (!e) return null;
  if (cible === "evenement") return { userId: user.id, titre: e.titre, texte: e.description, slug: e.slug, chemin: `/evenements/${e.slug}` };
  return e.compteRendu ? { userId: user.id, texte: e.compteRendu.contenu, slug: e.slug, chemin: `/evenements/${e.slug}` } : null;
}

export async function proposerTraduction(formData: FormData): Promise<ResultatTraduction> {
  const cible = formData.get("cible");
  if (!estCible(cible)) return { ok: false, message: "Demande invalide." };
  const s = await source(cible, String(formData.get("id") ?? ""));
  if (!s) return { ok: false, message: "Texte introuvable ou non modifiable." };
  if (await depasse(`traduction:${s.userId}`, 30, 60 * MINUTE)) return { ok: false, message: "Trop de traductions en une heure. Réessaie plus tard." };
  const r = await traduireEnAnglais(s.texte, "titre" in s ? s.titre : undefined);
  if (!r) return { ok: false, message: "L'IA ne répond pas pour le moment. Tu peux écrire la version anglaise toi-même." };
  return { ok: true, titre: r.titre, texte: r.texte };
}

export async function enregistrerTraduction(_e: EtatTraduction, formData: FormData): Promise<EtatTraduction> {
  const cible = formData.get("cible");
  if (!estCible(cible)) return { message: "Demande invalide." };
  const id = String(formData.get("id") ?? "");
  const s = await source(cible, id);
  if (!s) return { message: "Texte introuvable ou non modifiable." };
  // Champ vide = version anglaise retirée.
  const texte = String(formData.get("texteEn") ?? "").trim().slice(0, 10000) || null;
  const titre = String(formData.get("titreEn") ?? "").trim().slice(0, 120) || null;
  if (cible === "communaute") await db.communaute.update({ where: { id }, data: { descriptionEn: texte } });
  else if (cible === "evenement") await db.evenement.update({ where: { id }, data: { descriptionEn: texte, titreEn: texte ? titre : null } });
  else await db.compteRendu.update({ where: { evenementId: id }, data: { contenuEn: texte } });
  if ("communaute" in s && s.communaute) {
    updateTag(TAG_COMMUNAUTES);
    updateTag(tagCommunaute(s.communaute));
  }
  if ("slug" in s && s.slug) {
    updateTag(TAG_EVENEMENTS);
    updateTag(tagEvenement(s.slug));
  }
  revalidatePath(s.chemin);
  return { ok: true, message: texte ? "Version anglaise enregistrée." : "Version anglaise retirée." };
}
