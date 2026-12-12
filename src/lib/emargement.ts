import "server-only";
import { db } from "@/lib/db";
import { demanderIA } from "@/lib/ia/gemini";
import { CONSIGNE_EMARGEMENT, interpreterEmargement, rapprocher, SCHEMA_EMARGEMENT, type Inscrit, type Rapprochement } from "@/lib/ia/emargement";

// Une feuille papier peut être traitée jusqu'à 7 jours après la fin de l'événement.
export const DELAI_EMARGEMENT_JOURS = 7;
export const emargementOuvert = (ev: { debut: Date; fin: Date }, maintenant = Date.now()) =>
  maintenant >= ev.debut.getTime() && maintenant <= ev.fin.getTime() + DELAI_EMARGEMENT_JOURS * 24 * 3600_000;

// Inscrits (ou en liste d'attente) pas encore marqués présents.
export async function inscritsSansPresence(evenementId: string): Promise<Inscrit[]> {
  const lignes = await db.inscription.findMany({
    where: { evenementId, statut: { in: ["inscrit", "en_attente"] }, user: { presences: { none: { evenementId } } } },
    select: { user: { select: { id: true, name: true, email: true, telephone: true } } },
  });
  return lignes.map((l) => ({ userId: l.user.id, nom: l.user.name, email: l.user.email, telephone: l.user.telephone }));
}

export type LectureEmargement = { ok: true; rapprochements: Rapprochement[] } | { ok: false; message: string };

export async function lireEmargement(evenementId: string, image: ArrayBuffer, mime: string): Promise<LectureEmargement> {
  const lecture = await demanderIA({ parties: [{ mime, donnees: image }, CONSIGNE_EMARGEMENT], schema: SCHEMA_EMARGEMENT, interpreter: interpreterEmargement, delaiTotalMs: 50_000, delaiModeleMs: 25_000 });
  if (!lecture) return { ok: false, message: "L'IA n'a pas pu lire la feuille pour le moment. Coche les présents dans la liste du check-in." };
  if (!lecture.estEmargement || lecture.lignes.length === 0) return { ok: false, message: "Aucune ligne lisible : vérifie que la photo montre bien la feuille d'émargement, nette et entière." };
  return { ok: true, rapprochements: rapprocher(lecture.lignes, await inscritsSansPresence(evenementId)) };
}

// Présences confirmées par le responsable : seuls des inscrits sans présence sont acceptés.
export async function enregistrerEmargement(ev: { id: string; debut: Date }, scanneurId: string, userIds: string[]) {
  const permis = new Set((await inscritsSansPresence(ev.id)).map((i) => i.userId));
  const retenus = [...new Set(userIds)].filter((id) => permis.has(id)).slice(0, 500);
  if (retenus.length === 0) return 0;
  const r = await db.presence.createMany({
    data: retenus.map((userId) => ({ evenementId: ev.id, userId, mode: "manuel" as const, scanneeLe: ev.debut, scanneePar: scanneurId, appareilId: "emargement" })),
    skipDuplicates: true,
  });
  return r.count;
}
