import "server-only";
import { db } from "@/lib/db";
import { iaActive } from "@/lib/ia/gemini";
import { modererCommentaire, resumerAvis } from "@/lib/ia/redaction";
import { AVIS_MIN_RESUME } from "@/lib/ia/textes";

// Verdict de l'IA sur un commentaire public : signalé = masqué d'office en attendant l'IFT.
// « inconnu » (IA absente ou en panne) ne vaut jamais acceptation.
export async function verdictCommentaire(commentaire: string | null): Promise<{ etat: "acceptable" } | { etat: "signale"; motif: string } | { etat: "inconnu" }> {
  if (!commentaire) return { etat: "acceptable" };
  if (!iaActive) return { etat: "inconnu" };
  const v = await modererCommentaire(commentaire);
  if (!v) return { etat: "inconnu" };
  return v.acceptable ? { etat: "acceptable" } : { etat: "signale", motif: v.motif?.trim() || "Signalé par l'IA" };
}

// « Ce que les participants ont retenu » : régénéré quand de nouveaux avis visibles arrivent.
// Renvoie true si le résumé a changé.
export async function mettreAJourResume(evenementId: string) {
  if (!iaActive) return false;
  const ev = await db.evenement.findUnique({
    where: { id: evenementId },
    select: { titre: true, resumeAvisNb: true, resumeAvisLe: true, avis: { where: { masque: false }, select: { note: true, commentaire: true, recommande: true, updatedAt: true }, orderBy: { createdAt: "desc" } } },
  });
  if (!ev) return false;
  const avecTexte = ev.avis.filter((a) => a.commentaire);
  if (avecTexte.length < AVIS_MIN_RESUME) {
    if (ev.resumeAvisNb) await db.evenement.update({ where: { id: evenementId }, data: { resumeAvis: null, resumeAvisLe: null, resumeAvisNb: null } });
    return Boolean(ev.resumeAvisNb);
  }
  // Le résumé suit le dernier changement d'un avis visible (ajout, modification, masquage).
  const dernier = Math.max(...ev.avis.map((a) => a.updatedAt.getTime()));
  if (ev.resumeAvisNb === ev.avis.length && ev.resumeAvisLe && ev.resumeAvisLe.getTime() >= dernier) return false;
  const texte = await resumerAvis(ev.titre, ev.avis);
  if (!texte) return false;
  await db.evenement.update({ where: { id: evenementId }, data: { resumeAvis: texte, resumeAvisLe: new Date(), resumeAvisNb: ev.avis.length } });
  return true;
}
