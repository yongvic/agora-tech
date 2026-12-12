import "server-only";
import { db } from "@/lib/db";
import { iaActive } from "@/lib/ia/gemini";
import { modererCommentaire, resumerAvis } from "@/lib/ia/redaction";
import { AVIS_MIN_RESUME } from "@/lib/ia/textes";

// Verdict de l'IA sur un commentaire public : signalé = masqué d'office en attendant l'IFT.
export async function verdictCommentaire(commentaire: string | null) {
  if (!commentaire || !iaActive) return null;
  const v = await modererCommentaire(commentaire);
  return v && !v.acceptable ? { motif: v.motif?.trim() || "Signalé par l'IA" } : null;
}

// « Ce que les participants ont retenu » : régénéré quand de nouveaux avis visibles arrivent.
// Renvoie true si le résumé a changé.
export async function mettreAJourResume(evenementId: string) {
  if (!iaActive) return false;
  const ev = await db.evenement.findUnique({
    where: { id: evenementId },
    select: { titre: true, resumeAvisNb: true, avis: { where: { masque: false }, select: { note: true, commentaire: true, recommande: true }, orderBy: { createdAt: "desc" } } },
  });
  if (!ev) return false;
  const avecTexte = ev.avis.filter((a) => a.commentaire);
  if (avecTexte.length < AVIS_MIN_RESUME) {
    if (ev.resumeAvisNb) await db.evenement.update({ where: { id: evenementId }, data: { resumeAvis: null, resumeAvisLe: null, resumeAvisNb: null } });
    return Boolean(ev.resumeAvisNb);
  }
  if (ev.resumeAvisNb === ev.avis.length) return false;
  const texte = await resumerAvis(ev.titre, ev.avis);
  if (!texte) return false;
  await db.evenement.update({ where: { id: evenementId }, data: { resumeAvis: texte, resumeAvisLe: new Date(), resumeAvisNb: ev.avis.length } });
  return true;
}
