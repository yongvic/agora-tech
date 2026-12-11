import "server-only";
import { db } from "@/lib/db";
import { deposer, PRIORITE, traiterFile, type Message } from "@/lib/canaux/envoi";
import { preparerLettre } from "@/lib/canaux/lettre";
import { lienConfirmation, messagesAdmins, notifierPromotion } from "@/lib/canaux/notifications";
import { PREAVIS_JOURS } from "@/lib/conventions";
import { jourLong, plage } from "@/lib/evenements";
import { assurerAttestation } from "@/lib/apres";
import { libererPlace } from "@/lib/inscriptions";
import { nettoyerLimites } from "@/lib/limite";
import { origineSite } from "@/lib/site";

// Tâche quotidienne (cron Vercel, 8 h à Lomé). Chaque message a une clé unique :
// relancer la tâche le même jour n'envoie rien en double.
const JOUR = 86_400_000;
const prenom = (nom: string) => nom.split(" ")[0];

export async function tacheQuotidienne(maintenant = Date.now()) {
  const aujourdhui = Math.floor(maintenant / JOUR) * JOUR; // Lomé = UTC
  const jour = (n: number) => ({ gte: new Date(aujourdhui + n * JOUR), lt: new Date(aujourdhui + (n + 1) * JOUR) });
  const origine = origineSite();
  const messages: Message[] = [];
  const bilan = { demandesConfirmation: 0, rappels: 0, placesLiberees: 0, suivisApres: 0, alertesConventions: 0, lettre: false };

  // 1. J-2 : demander aux inscrits de confirmer leur venue.
  const aConfirmer = await db.inscription.findMany({
    where: { statut: "inscrit", confirmeLe: null, evenement: { statut: "publie", debut: jour(2) } },
    select: { id: true, user: { select: { name: true, email: true } }, evenement: { select: { titre: true, slug: true, debut: true, fin: true } } },
  });
  for (const i of aConfirmer) {
    const ev = i.evenement;
    messages.push({
      cle: `confirmer:${i.id}`,
      priorite: PRIORITE.critique,
      destinataire: i.user.email,
      contenu: {
        sujet: `Confirme ta venue : ${ev.titre}`,
        titre: "Tu viens toujours ?",
        paragraphes: [
          `Bonjour ${prenom(i.user.name)},`,
          `« ${ev.titre} » a lieu après-demain, ${jourLong(ev.debut)}, ${plage(ev.debut, ev.fin)}, à l'Institut français du Togo.`,
          "Confirme ta venue avant demain 8 h. Sans confirmation, ta place sera donnée à la première personne de la liste d'attente.",
        ],
        bouton: { texte: "Je confirme", url: lienConfirmation(i.id) },
        boutonSecondaire: { texte: "Je ne viens plus", url: lienConfirmation(i.id) },
      },
    });
  }
  bilan.demandesConfirmation = aConfirmer.length;

  // 2. J-1 : libérer les places non confirmées (seulement si la demande a bien été envoyée).
  const nonConfirmees = await db.inscription.findMany({
    where: { statut: "inscrit", confirmeLe: null, evenement: { statut: "publie", debut: jour(1) } },
    select: { id: true, evenementId: true },
  });
  const demandesEnvoyees = new Set(
    (await db.fileMessage.findMany({ where: { cle: { in: nonConfirmees.map((i) => `confirmer:${i.id}`) }, statut: "envoye" }, select: { cle: true } })).map((m) => m.cle),
  );
  for (const i of nonConfirmees) {
    if (!demandesEnvoyees.has(`confirmer:${i.id}`)) continue;
    const r = await libererPlace(i.id);
    if (r.liberee) bilan.placesLiberees++;
    if (r.promu) await notifierPromotion(r.promu, i.evenementId);
  }

  // 3. J-1 : rappel aux inscrits confirmés.
  const aRappeler = await db.inscription.findMany({
    where: { statut: "inscrit", confirmeLe: { not: null }, evenement: { statut: "publie", debut: jour(1) } },
    select: { id: true, user: { select: { name: true, email: true } }, evenement: { select: { titre: true, debut: true, fin: true, salle: { select: { nom: true } } } } },
  });
  for (const i of aRappeler) {
    const ev = i.evenement;
    messages.push({
      cle: `rappel:${i.id}`,
      priorite: PRIORITE.critique,
      destinataire: i.user.email,
      contenu: {
        sujet: `Demain : ${ev.titre}`,
        titre: "C'est demain !",
        paragraphes: [
          `Bonjour ${prenom(i.user.name)},`,
          `Rendez-vous demain, ${jourLong(ev.debut)}, ${plage(ev.debut, ev.fin)}${ev.salle ? `, ${ev.salle.nom}` : ""}, à l'Institut français du Togo.`,
          "Présente ton QR code à l'entrée : il est dans ton passeport.",
        ],
        bouton: { texte: "Mon QR code", url: `${origine}/mon-espace/passeport` },
      },
    });
  }
  bilan.rappels = aRappeler.length;

  // 4. Le lendemain : avis et attestation pour les présents.
  const presences = await db.presence.findMany({
    where: { evenement: { statut: "publie", fin: jour(-1) } },
    select: { userId: true, user: { select: { name: true, email: true } }, evenement: { select: { id: true, slug: true, titre: true } } },
  });
  for (const p of presences) {
    messages.push({
      cle: `apres:${p.evenement.id}:${p.userId}`,
      destinataire: p.user.email,
      contenu: {
        sujet: `Merci d'être venu·e : ${p.evenement.titre}`,
        titre: "Merci d'être venu·e !",
        paragraphes: [`Bonjour ${prenom(p.user.name)},`, `Ton avis sur « ${p.evenement.titre} » aide la communauté à s'améliorer. Ton attestation de participation est prête.`],
        bouton: { texte: "Donner mon avis", url: `${origine}/evenements/${p.evenement.slug}/avis` },
        boutonSecondaire: { texte: "Mes attestations", url: `${origine}/mon-espace` },
      },
    });
  }
  bilan.suivisApres = presences.length;
  // Attestations émises dès le lendemain (nom figé ce jour-là), sans attendre que la personne ouvre son espace.
  for (const p of presences) await assurerAttestation(p.evenement.id, p.userId);

  // 5. IFT : conventions qui entrent dans le préavis (une alerte par échéance).
  const conventions = await db.convention.findMany({
    where: { statut: "active", dateEcheance: { lte: new Date(maintenant + (PREAVIS_JOURS - 1) * JOUR) } },
    select: { id: true, numero: true, objet: true, dateEcheance: true, communaute: { select: { nom: true } } },
  });
  for (const c of conventions) {
    const expiree = c.dateEcheance.getTime() + JOUR <= maintenant;
    messages.push(
      ...(await messagesAdmins(`convention:${c.id}:${c.dateEcheance.toISOString().slice(0, 10)}:${expiree ? "expiree" : "preavis"}`, {
        sujet: `Convention ${expiree ? "expirée" : "à renouveler"} : ${c.communaute.nom}`,
        titre: expiree ? "Une convention a expiré" : "Une convention arrive à échéance",
        paragraphes: [`Convention C-${String(c.numero).padStart(3, "0")} avec ${c.communaute.nom} : ${c.objet}.`, `Échéance : ${jourLong(c.dateEcheance)}.`],
        bouton: { texte: "Voir la convention", url: `${origine}/admin/conventions/${c.numero}` },
      })),
    );
    bilan.alertesConventions++;
  }

  await deposer(messages);
  await nettoyerLimites(maintenant);

  // 6. Le lundi : brouillon de la lettre d'info de la semaine.
  if (new Date(aujourdhui).getUTCDay() === 1) bilan.lettre = await preparerLettre(aujourdhui);

  const envoi = await traiterFile();
  return { ...bilan, ...envoi };
}
