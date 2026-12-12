"use server";

import { THEMES } from "@/lib/communautes";
import { resumeConventions } from "@/lib/conventions";
import { maintenantMs } from "@/lib/evenements";
import { repondreQuestionImpact } from "@/lib/ia/redaction";
import { anneesDisponibles, calculerImpact, type Impact } from "@/lib/impact";
import { depasse, MINUTE } from "@/lib/limite";
import { exigerRole } from "@/lib/session";

export type EtatQuestion = { question?: string; reponse?: string; erreur?: string };

// Les chiffres utiles, sans aucune donnée personnelle : totaux par année, par mois, par communauté, par thème.
function essentiel(i: Impact) {
  return {
    annee: i.annee,
    evenements: i.evenements,
    communautesActives: i.communautesActives,
    participantsUniques: i.participantsUniques,
    presences: i.presences,
    tauxRetour: i.tauxRetour,
    personnesParGenre: i.genres,
    partFemmes: i.partFemmes,
    tauxPresence: i.tauxPresence,
    noteMoyenne: i.noteMoyenne,
    nombreAvis: i.nombreAvis,
    trancheAge: i.tranches.compte,
    situation: i.statuts.compte,
    participantsParMois: i.parMois.map((m) => ({ mois: m.mois + 1, participants: m.participants, evenements: m.evenements })),
    communautes: i.topCommunautes.map((c) => ({ nom: c.nom, evenements: c.evenements, participants: c.participants, note: c.note })),
  };
}

// Question en langage courant (« Combien de jeunes femmes en 2026 ? ») : l'IA répond à partir des chiffres
// calculés par le portail, jamais à partir de la base elle-même.
export async function poserQuestionImpact(_e: EtatQuestion, formData: FormData): Promise<EtatQuestion> {
  const { user } = await exigerRole("admin_ift");
  const question = String(formData.get("question") ?? "").trim().slice(0, 300);
  if (question.length < 5) return { erreur: "Pose une question, par exemple : « Combien de femmes sont venues en 2026 ? »" };
  if (await depasse(`impact-ia:${user.id}`, 30, 60 * MINUTE)) return { question, erreur: "Trop de questions en une heure. Réessaie plus tard." };
  const maintenant = maintenantMs();
  const anneeCourante = new Date(maintenant).getUTCFullYear();
  const annees = (await anneesDisponibles(anneeCourante)).slice(0, 4);
  const [parAnnee, parTheme, conventions] = await Promise.all([
    Promise.all(annees.map(async (annee) => essentiel(await calculerImpact({ annee }, maintenant)))),
    Promise.all(
      THEMES.map(async (theme) => {
        const i = await calculerImpact({ annee: anneeCourante, theme }, maintenant);
        return { theme, evenements: i.evenements, participantsUniques: i.participantsUniques, partFemmes: i.partFemmes };
      }),
    ),
    resumeConventions(maintenant),
  ]);
  const reponse = await repondreQuestionImpact(question, {
    aujourdhui: new Date(maintenant).toISOString().slice(0, 10),
    parAnnee,
    [`parTheme${anneeCourante}`]: parTheme,
    conventions,
  });
  if (!reponse) return { question, erreur: "L'IA ne répond pas pour le moment. Les chiffres restent visibles ci-dessous." };
  return { question, reponse };
}
