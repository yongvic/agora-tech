import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

export const QUESTIONS_MAX = 3;
export const QUESTION_MAX = 150;
export const REPONSE_MAX = 500;

export function questionsAdhesion(valeur: unknown): string[] {
  if (!Array.isArray(valeur)) return [];
  return [...new Set(valeur.filter((v): v is string => typeof v === "string")
    .map(v => v.trim().slice(0, QUESTION_MAX)).filter(Boolean))].slice(0, QUESTIONS_MAX);
}

export function reponsesAdhesion(valeur: unknown): { question: string; reponse: string }[] {
  if (!Array.isArray(valeur)) return [];
  return valeur.filter((v): v is { question: string; reponse: string } =>
    typeof v?.question === "string" && typeof v?.reponse === "string");
}

export async function deposerAdhesion(userId: string, slug: string, formulaire: FormData) {
  return db.$transaction(async tx => {
    const c = await tx.communaute.findFirst({
      where: { slug, statut: "validee" },
      select: { id: true, modeAdhesion: true, questionsAdhesion: true },
    });
    if (!c) return "introuvable";
    const questions = questionsAdhesion(c.questionsAdhesion);
    if ((questions.length || formulaire.has("questions")) && formulaire.get("questions") !== JSON.stringify(questions)) return "questions-modifiees";
    const reponses = [];
    for (const [i, question] of questions.entries()) {
      const valeur = formulaire.get(`reponse-${i}`);
      if (valeur === null) continue;
      if (typeof valeur !== "string" || valeur.length > REPONSE_MAX) return "reponse-invalide";
      if (valeur.trim()) reponses.push({ question, reponse: valeur.trim() });
    }
    const statut = c.modeAdhesion === "libre" ? "membre" : "en_attente";
    await tx.membreCommunaute.createMany({
      data: { userId, communauteId: c.id, statut, rejointLe: statut === "membre" ? new Date() : null, ...(reponses.length && { reponses }) },
      skipDuplicates: true,
    });
    return "enregistree";
  });
}

export function communauteGeree(communauteId: string, userId: string, role: string): Prisma.CommunauteWhereInput {
  return { id: communauteId, ...(role === "admin_ift" ? {} : { responsables: { some: { userId } } }) };
}

export async function appliquerDecision(communauteId: string, responsableId: string, role: string, userId: string, decision: string) {
  const communaute = communauteGeree(communauteId, responsableId, role);
  if (decision === "retirer") return db.membreCommunaute.deleteMany({ where: { communaute, userId, statut: { in: ["membre", "refusee"] } } });
  if (decision !== "membre" && decision !== "refusee") return { count: 0 };
  return db.membreCommunaute.updateMany({
    where: { communaute: { ...communaute, statut: "validee" }, userId, statut: "en_attente" },
    data: { statut: decision, rejointLe: decision === "membre" ? new Date() : null },
  });
}
