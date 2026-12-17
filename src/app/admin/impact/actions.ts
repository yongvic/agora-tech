"use server";

import { z } from "zod";
import { THEMES } from "@/lib/communautes";
import { deposerEtEnvoyer, emailActif, TAILLE_MAX_PIECES } from "@/lib/canaux/envoi";
import { estDemo } from "@/lib/demo";
import { pdfRapportAnnuel } from "@/lib/rapport";
import { resumeConventions } from "@/lib/conventions";
import { db } from "@/lib/db";
import { maintenantMs } from "@/lib/evenements";
import { repondreQuestionImpact } from "@/lib/ia/redaction";
import { anneesDisponibles, calculerImpact, type Impact } from "@/lib/impact";
import { depasse, MINUTE } from "@/lib/limite";
import { exigerRole } from "@/lib/session";

export type EtatQuestion = { question?: string; reponse?: string; erreur?: string };

// Événements et présences par thème pour l'année, en une seule requête légère.
async function chiffresParTheme(annee: number) {
  const evenements = await db.evenement.findMany({
    where: { statut: "publie", debut: { gte: new Date(Date.UTC(annee, 0, 1)), lt: new Date(Date.UTC(annee + 1, 0, 1)) } },
    select: { themes: true, _count: { select: { presences: true } } },
  });
  return THEMES.map((theme) => {
    const liste = evenements.filter((e) => e.themes.includes(theme));
    return { theme, evenements: liste.length, presences: liste.reduce((n, e) => n + e._count.presences, 0) };
  }).filter((t) => t.evenements > 0);
}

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
    chiffresParTheme(anneeCourante),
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

// ---------- Envoi du rapport annuel par email (pièce jointe PDF) ----------

export type EtatEnvoiRapport = { ok?: boolean; message?: string };

const schemaEnvoi = z.object({
  annee: z.coerce.number().int().min(2020).max(2100),
  destinataires: z
    .string()
    .max(600)
    .transform((v) => [...new Set(v.split(/[,;\s]+/).map((e) => e.trim().toLowerCase()).filter(Boolean))])
    .pipe(z.array(z.email("Une adresse est invalide.")).min(1, "Indique au moins une adresse.").max(5, "5 destinataires au maximum.")),
  mot: z.string().trim().max(1000).optional().transform((v) => v || null),
});

export async function envoyerRapportParEmail(_e: EtatEnvoiRapport, formData: FormData): Promise<EtatEnvoiRapport> {
  const { user } = await exigerRole("admin_ift");
  const r = schemaEnvoi.safeParse(Object.fromEntries(formData));
  if (!r.success) return { message: r.error.issues[0]?.message ?? "Formulaire invalide." };
  if (await depasse(`rapport-email:${user.id}`, 10, 60 * MINUTE)) return { message: "Trop d'envois en une heure. Réessaie plus tard." };
  const maintenant = maintenantMs();
  const anneeCourante = new Date(maintenant).getUTCFullYear();
  if (!(await anneesDisponibles(anneeCourante)).includes(r.data.annee)) return { message: "Année indisponible." };
  const [impact, conventions] = await Promise.all([calculerImpact({ annee: r.data.annee }, maintenant), resumeConventions(maintenant)]);
  const pdf = Buffer.from(await pdfRapportAnnuel(impact, conventions));
  if (pdf.length > TAILLE_MAX_PIECES) return { message: "Le rapport est trop lourd pour être envoyé par email : télécharge-le et joins-le toi-même." };
  const nom = `agora-tech-rapport-impact-${r.data.annee}.pdf`;
  const horodatage = Date.now();
  const n = await deposerEtEnvoyer(
    r.data.destinataires.map((destinataire) => ({
      cle: `rapport:${r.data.annee}:${destinataire}:${horodatage}`,
      destinataire,
      contenu: {
        sujet: `Rapport d'impact ${r.data.annee} des communautés tech de l'IFT`,
        titre: `Rapport d'impact ${r.data.annee}`,
        paragraphes: [
          "Bonjour,",
          ...(r.data.mot ? r.data.mot.split(/\n{2,}/) : []),
          `Vous trouverez en pièce jointe le rapport d'impact ${r.data.annee} d'Agora Tech, le portail des communautés tech de l'Institut français du Togo : ${impact.evenements} événements, ${impact.participantsUniques} participants uniques, ${impact.presences - impact.expressNonConfirmees} présences vérifiées.`,
          `Envoyé par ${user.name}, Institut français du Togo.`,
        ],
      },
      piecesJointes: [{ nom, type: "application/pdf", base64: pdf.toString("base64") }],
    })),
  );
  if (!emailActif) return { ok: true, message: estDemo ? "Site de démonstration : le message est préparé, mais aucun email n'est envoyé." : "Message préparé, mais l'envoi des emails n'est pas configuré." };
  return { ok: true, message: n ? `Rapport envoyé à ${r.data.destinataires.join(", ")}.` : "Aucune adresse valide." };
}
