"use server";

import { revalidatePath, updateTag } from "next/cache";
import { after } from "next/server";
import { db } from "@/lib/db";
import { envoyerMessageAuxInscrits, notifierChangementHoraire, notifierPromotion } from "@/lib/canaux/notifications";
import { tagEvenement, TAG_EVENEMENTS } from "@/lib/evenements";
import { depasse, MINUTE } from "@/lib/limite";
import { modifierEvenement, schemaMessage, schemaModification } from "@/lib/modification";
import { synchroniserApres } from "@/lib/notion/sync";
import { exigerRole } from "@/lib/session";
import { enregistrerAffiche } from "@/lib/affiches";
import { supprimerFichier } from "@/lib/fichiers";

export type EtatGestion = { ok?: boolean; message?: string; erreurs?: Record<string, string> };

// L'événement doit appartenir à une communauté que la personne gère (ou la personne est l'IFT).
async function evenementGere(evenementId: string) {
  const { user, role } = await exigerRole("responsable", "admin_ift");
  const ev = await db.evenement.findFirst({
    where: role === "admin_ift" ? { id: evenementId } : { id: evenementId, communaute: { responsables: { some: { userId: user.id } } } },
    select: { id: true, slug: true, affiche: true, demande: { select: { numero: true } } },
  });
  return ev ? { ev, user, admin: role === "admin_ift" } : null;
}

function rafraichir(slug: string, numero?: number) {
  updateTag(TAG_EVENEMENTS);
  updateTag(tagEvenement(slug));
  if (numero) {
    revalidatePath(`/communaute/demandes/${numero}`);
    revalidatePath(`/admin/demandes/${numero}`);
  }
}

export async function modifierEvenementAction(_e: EtatGestion, formData: FormData): Promise<EtatGestion> {
  const g = await evenementGere(String(formData.get("evenementId") ?? ""));
  if (!g) return { message: "Tu ne gères pas cet événement." };
  const r = schemaModification.safeParse({ ...Object.fromEntries(formData), themes: formData.getAll("themes").map(String) });
  if (!r.success) {
    const erreurs: Record<string, string> = {};
    for (const i of r.error.issues) erreurs[String(i.path[0])] ??= i.message;
    return { erreurs, message: "Vérifie les champs signalés." };
  }
  const res = await modifierEvenement(g.ev.id, { admin: g.admin }, r.data);
  if (!res.ok) return { message: res.message, ...(res.champ ? { erreurs: { [res.champ]: res.message } } : {}) };
  for (const userId of res.promus) await notifierPromotion(userId, g.ev.id);
  if (res.horaireChange) await notifierChangementHoraire(g.ev.id);
  synchroniserApres();
  rafraichir(g.ev.slug, g.ev.demande?.numero);
  return { ok: true, message: res.horaireChange ? "Événement modifié. Les inscrits sont prévenus du nouvel horaire." : "Événement modifié." };
}

export async function envoyerMessageAction(_e: EtatGestion, formData: FormData): Promise<EtatGestion> {
  const g = await evenementGere(String(formData.get("evenementId") ?? ""));
  if (!g) return { message: "Tu ne gères pas cet événement." };
  const r = schemaMessage.safeParse(Object.fromEntries(formData));
  if (!r.success) {
    const erreurs: Record<string, string> = {};
    for (const i of r.error.issues) erreurs[String(i.path[0])] ??= i.message;
    return { erreurs };
  }
  // Trois messages par événement et par jour : assez pour prévenir, pas assez pour harceler.
  if (await depasse(`message-inscrits:${g.ev.id}`, 3, 24 * 3600_000)) return { message: "Trois messages déjà envoyés aujourd'hui pour cet événement." };
  const n = await envoyerMessageAuxInscrits(g.ev.id, g.user.name, { sujet: r.data.sujet, texte: r.data.texte, attente: r.data.attente === "oui" });
  return { ok: true, message: `Message envoyé à ${n} personne${n > 1 ? "s" : ""}.` };
}

// Ajouter, changer ou retirer l'affiche d'un événement publié (à tout moment : c'est un visuel).
export async function changerAfficheAction(_e: EtatGestion, formData: FormData): Promise<EtatGestion> {
  const g = await evenementGere(String(formData.get("evenementId") ?? ""));
  if (!g) return { message: "Tu ne gères pas cet événement." };
  let affiche: string | null = null;
  if (formData.get("retirer") !== "1") {
    if (await depasse(`affiche:${g.user.id}`, 20, 60 * MINUTE)) return { message: "Trop d'affiches envoyées en une heure. Réessaie un peu plus tard." };
    const fichier = formData.get("affiche");
    if (!(fichier instanceof File) || fichier.size === 0) return { message: "Choisis une image." };
    const r = await enregistrerAffiche(fichier);
    if (!r.ok) return { message: r.message };
    affiche = r.url;
  }
  await db.$transaction([
    db.evenement.update({ where: { id: g.ev.id }, data: { affiche } }),
    db.demandeSalle.updateMany({ where: { evenement: { id: g.ev.id } }, data: { affiche } }),
  ]);
  // L'ancienne affiche n'est plus servie : on la retire du stockage, sauf si un autre événement l'utilise encore.
  const ancienne = g.ev.affiche;
  if (ancienne && ancienne !== affiche) {
    const ailleurs = await db.evenement.count({ where: { affiche: ancienne } }) + await db.demandeSalle.count({ where: { affiche: ancienne } });
    if (!ailleurs) after(() => supprimerFichier(ancienne));
  }
  rafraichir(g.ev.slug, g.ev.demande?.numero);
  return { ok: true, message: affiche ? "Affiche enregistrée." : "Affiche retirée : un visuel est généré à la place." };
}
