import "server-only";
import { demanderIA, type PartieIA } from "./gemini";
import {
  CONSIGNE_MODERATION,
  consignePhoto,
  consigneCompteRendu,
  consigneLettre,
  consigneQuestionImpact,
  consigneResume,
  consigneTraduction,
  interpreterModeration,
  interpreterTraduction,
  lireTexte,
  SCHEMA_MODERATION,
  SCHEMA_TEXTE,
  SCHEMA_TRADUCTION,
  type ContexteEvenement,
} from "./textes";

// Brouillon de compte rendu à partir de notes et/ou d'un mémo vocal (Gemini comprend l'audio directement).
export async function redigerCompteRendu(c: ContexteEvenement, notes: string, audio?: { mime: string; donnees: ArrayBuffer }) {
  const parties: PartieIA[] = [consigneCompteRendu(c, Boolean(notes), Boolean(audio))];
  if (audio) parties.push({ mime: audio.mime, donnees: audio.donnees });
  if (notes) parties.push(`--- NOTES ---\n${notes.slice(0, 6000)}\n--- FIN ---`);
  return demanderIA({ parties, schema: SCHEMA_TEXTE, interpreter: lireTexte(5000, 100), delaiTotalMs: 55_000, delaiModeleMs: 30_000 });
}

// Modération d'un commentaire public. L'IA ne bloque jamais seule : un commentaire signalé est masqué
// en attendant la décision de l'IFT. Sans réponse (IA absente, panne), le commentaire passe.
export async function modererCommentaire(commentaire: string) {
  return demanderIA({
    parties: [CONSIGNE_MODERATION, `--- COMMENTAIRE ---\n${commentaire.slice(0, 1000)}\n--- FIN ---`],
    schema: SCHEMA_MODERATION,
    interpreter: interpreterModeration,
    delaiTotalMs: 12_000,
    delaiModeleMs: 8_000,
    temperature: 0,
  });
}

export async function resumerAvis(titre: string, avis: { note: number; commentaire: string | null; recommande: boolean | null }[]) {
  return demanderIA({ parties: [consigneResume(titre, avis.slice(0, 80))], schema: SCHEMA_TEXTE, interpreter: lireTexte(600, 30), delaiTotalMs: 30_000 });
}

export async function repondreQuestionImpact(question: string, donnees: unknown) {
  return demanderIA({ parties: [consigneQuestionImpact(question, donnees)], schema: SCHEMA_TEXTE, interpreter: lireTexte(1200, 5), delaiTotalMs: 30_000, temperature: 0 });
}

export async function redigerIntroLettre(contenu: string) {
  return demanderIA({ parties: [consigneLettre(contenu)], schema: SCHEMA_TEXTE, interpreter: lireTexte(600, 20), delaiTotalMs: 30_000 });
}

export async function traduireEnAnglais(texte: string, titre?: string) {
  return demanderIA({
    parties: [consigneTraduction(Boolean(titre)), titre ? `--- TITLE ---\n${titre}\n--- TEXT ---\n${texte.slice(0, 8000)}` : `--- TEXT ---\n${texte.slice(0, 8000)}`],
    schema: SCHEMA_TRADUCTION,
    interpreter: interpreterTraduction,
    delaiTotalMs: 40_000,
    delaiModeleMs: 20_000,
  });
}

export async function decrirePhoto(titre: string, image: { mime: string; donnees: ArrayBuffer }) {
  return demanderIA({ parties: [consignePhoto(titre), image], schema: SCHEMA_TEXTE, interpreter: lireTexte(200, 8), delaiTotalMs: 30_000 });
}
