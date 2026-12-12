import "server-only";
import { estDemo } from "@/lib/demo";
import { after } from "next/server";
import nodemailer, { type Transporter } from "nodemailer";
import { db } from "@/lib/db";
import { rendre, type Contenu } from "@/lib/canaux/gabarit";

// Emails envoyés par un compte Gmail (mot de passe d'application), série 14.
// Le module cache l'outil : passer plus tard à un autre service ne change que ce fichier.
// Jamais d'envoi depuis le site de démonstration, même si des identifiants Gmail y étaient saisis par erreur.
export const emailActif = !estDemo && Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);

const MAX_TENTATIVES = 5;
const PAR_TOUR = 100; // un passage reste court (une fonction serverless a une durée limitée)

// Gmail refuse tout envoi au-delà de 500 emails sur 24 h glissantes, et bloque alors le compte pour la journée.
// On s'arrête avant, et on garde une réserve que la lettre d'info ne peut jamais consommer.
export const QUOTA_JOUR = 450;
export const RESERVE_CRITIQUE = 100;

// Priorités : les messages critiques passent avant tout le reste.
export const PRIORITE = { critique: 0, normale: 1, lettre: 2 } as const;

let transport: Transporter | null = null;
function transporteur() {
  // Second verrou : même un appel oublié ne peut rien envoyer depuis le site de démonstration.
  if (estDemo) throw new Error("Site de démonstration : aucun email n'est envoyé.");
  transport ??= nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
  });
  return transport;
}

// Pièces jointes (rapport d'impact) : conservées en base64 dans la file, 2 Mo au total au plus.
export type PieceJointe = { nom: string; type: string; base64: string };
export type Message = { cle: string; destinataire: string; contenu: Contenu; priorite?: number; desabonnement?: string; piecesJointes?: PieceJointe[] };
export const TAILLE_MAX_PIECES = 2 * 1024 * 1024;

// Dépose des messages dans la file. Une clé déjà connue est ignorée : jamais deux fois le même message.
export async function deposer(messages: Message[]) {
  // Les domaines réservés (.test, .example, .invalid, .localhost) ne reçoivent jamais d'email : comptes de test.
  const valides = messages.filter((m) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.destinataire) && !/\.(test|example|invalid|localhost)$/i.test(m.destinataire));
  if (valides.length === 0) return 0;
  const r = await db.fileMessage.createMany({
    data: valides.map((m) => {
      const { sujet, html, texte } = rendre(m.contenu);
      const pieces = m.piecesJointes?.length && m.piecesJointes.reduce((n, p) => n + p.base64.length * 0.75, 0) <= TAILLE_MAX_PIECES ? m.piecesJointes : undefined;
      return { cle: m.cle, destinataire: m.destinataire.toLowerCase(), sujet, html, texte, priorite: m.priorite ?? PRIORITE.normale, desabonnement: m.desabonnement ?? null, ...(pieces ? { piecesJointes: pieces } : {}) };
    }),
    skipDuplicates: true,
  });
  return r.count;
}

// Dépose puis envoie juste après la réponse, sans faire attendre la personne.
export async function deposerEtEnvoyer(messages: Message[]) {
  const n = await deposer(messages);
  if (n > 0) envoyerApres();
  return n;
}

export function envoyerApres() {
  if (!emailActif) return;
  after(async () => {
    try {
      await traiterFile();
    } catch (e) {
      console.error("Envoi des emails :", e);
    }
  });
}

// Envoi immédiat, hors file, des messages qui contiennent un lien personnel (mot de passe, vérification d'email) :
// ils n'attendent pas derrière la file, et leur contenu n'est jamais conservé en base (le lien donnerait accès
// au compte). Seule une trace (destinataire, sujet, résultat) est gardée, avec le canal « email_direct ».
export async function envoyerDirect(destinataire: string, contenu: Contenu, cle: string) {
  const { sujet, html, texte } = rendre(contenu);
  const trace = { canal: "email_direct", destinataire: destinataire.toLowerCase(), sujet, texte: "(contenu non conservé : lien personnel)", cle };
  // La trace ne doit jamais faire échouer la demande (ni la faire croire échouée après un envoi réussi).
  const tracer = async (data: { statut: "envoye" | "echec"; erreur?: string; envoyeLe?: Date }) => {
    try {
      await db.fileMessage.create({ data: { ...trace, ...data, tentatives: emailActif ? 1 : 0 } });
    } catch (e) {
      console.error("Trace d'envoi direct :", e);
    }
  };
  if (!emailActif) {
    await tracer({ statut: "echec", erreur: "Envoi des emails non configuré." });
    return false;
  }
  // Les liens personnels comptent aussi dans la limite de Gmail : au-delà, le compte serait bloqué pour tous.
  if ((await envoyesSur24h()) >= QUOTA_JOUR) {
    await tracer({ statut: "echec", erreur: "Quota journalier atteint : réessayer plus tard." });
    return false;
  }
  try {
    await transporteur().sendMail({ from: { name: "Agora Tech", address: process.env.GMAIL_USER! }, to: destinataire, subject: sujet, text: texte, html });
  } catch (e) {
    const erreur = e instanceof Error ? e.message.slice(0, 500) : "Erreur inconnue";
    console.error("Envoi direct :", erreur);
    await tracer({ statut: "echec", erreur });
    return false;
  }
  await tracer({ statut: "envoye", envoyeLe: new Date() });
  return true;
}

// Erreurs de Gmail qui signalent un quota ou un blocage temporaire : rien ne sert d'insister.
const estErreurQuota = (message: string) => /\b(421|454|550[ -]5\.4\.5)\b|limit exceeded|rate limit|too many/i.test(message);

// Délai avant l'essai suivant : 5 min, 10, 20, 40...
const delaiEssai = (tentatives: number) => 5 * 60_000 * 2 ** Math.max(0, tentatives - 1);

type Envoi = { destinataire: string; sujet: string; texte: string; html: string | null; desabonnement: string | null; piecesJointes?: unknown };

function envoyerParGmail(m: Envoi) {
  return transporteur().sendMail({
    from: { name: "Agora Tech", address: process.env.GMAIL_USER! },
    to: m.destinataire,
    subject: m.sujet,
    text: m.texte,
    html: m.html ?? undefined,
    attachments: Array.isArray(m.piecesJointes)
      ? (m.piecesJointes as PieceJointe[]).map((p) => ({ filename: p.nom, contentType: p.type, content: p.base64, encoding: "base64" }))
      : undefined,
    // Désabonnement en un clic reconnu par les messageries (exigé pour les envois groupés).
    ...(m.desabonnement
      ? { list: { unsubscribe: { url: m.desabonnement, comment: "Se désabonner" } }, headers: { "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }
      : {}),
  });
}

// Emails partis ou en cours d'envoi (file et envois directs) sur les dernières 24 h : c'est ce que Gmail compte.
// Les messages « envoi » (réservés par un autre traitement) comptent déjà : deux traitements simultanés
// ne peuvent pas dépenser deux fois la même marge.
export async function envoyesSur24h(maintenant = Date.now()) {
  return db.fileMessage.count({ where: { statut: { in: ["envoye", "envoi"] }, canal: { in: ["email", "email_direct"] }, envoyeLe: { gt: new Date(maintenant - 24 * 3600_000) } } });
}

// Envoie les messages en attente, les critiques d'abord, sans dépasser le quota du jour.
// Chaque message est « réservé » avant l'envoi : deux traitements lancés en même temps ne l'envoient jamais deux fois.
// `envoyer` remplace Gmail pendant les tests.
export async function traiterFile(options: { limite?: number; envoyer?: (m: Envoi) => Promise<unknown>; maintenant?: number } = {}) {
  const envoyer = options.envoyer ?? (emailActif ? envoyerParGmail : null);
  if (!envoyer) return { envoyes: 0, echecs: 0, quotaAtteint: false };
  const maintenant = options.maintenant ?? Date.now();
  // Un envoi resté « en cours » plus de 10 minutes (fonction interrompue) est remis en attente.
  await db.fileMessage.updateMany({ where: { statut: "envoi", envoyeLe: { lt: new Date(maintenant - 10 * 60_000) } }, data: { statut: "en_attente", envoyeLe: null } });

  const restant = QUOTA_JOUR - (await envoyesSur24h(maintenant));
  const lot = await db.fileMessage.findMany({
    where: { statut: "en_attente", canal: "email", prochainEssai: { lte: new Date(maintenant) } },
    orderBy: [{ priorite: "asc" }, { createdAt: "asc" }],
    take: Math.min(options.limite ?? PAR_TOUR, Math.max(0, restant)),
    select: { id: true, destinataire: true, sujet: true, texte: true, html: true, desabonnement: true, tentatives: true, priorite: true, piecesJointes: true },
  });
  let envoyes = 0;
  let echecs = 0;
  let quotaAtteint = restant <= 0;
  for (const m of lot) {
    // Recompté avant chaque message (un autre traitement peut tourner en même temps).
    const libre = QUOTA_JOUR - (await envoyesSur24h(maintenant));
    // La lettre d'info laisse toujours de la place aux messages critiques du reste de la journée.
    if (libre <= 0 || (m.priorite >= PRIORITE.lettre && libre <= RESERVE_CRITIQUE)) {
      quotaAtteint = true;
      break;
    }
    const reserve = await db.fileMessage.updateMany({ where: { id: m.id, statut: "en_attente" }, data: { statut: "envoi", envoyeLe: new Date() } }); // heure de réservation
    if (reserve.count === 0) continue;
    try {
      await envoyer(m);
    } catch (e) {
      const erreur = e instanceof Error ? e.message.slice(0, 500) : "Erreur inconnue";
      if (estErreurQuota(erreur)) {
        // Quota ou blocage de Gmail : le message n'est pas en cause, il repart dans une heure sans compter d'essai.
        await db.fileMessage.update({ where: { id: m.id }, data: { statut: "en_attente", envoyeLe: null, erreur, prochainEssai: new Date(maintenant + 3600_000) } });
        quotaAtteint = true;
        break;
      }
      const tentatives = m.tentatives + 1;
      await db.fileMessage.update({
        where: { id: m.id },
        data: {
          statut: tentatives >= MAX_TENTATIVES ? "echec" : "en_attente",
          envoyeLe: null,
          tentatives,
          erreur,
          prochainEssai: new Date(maintenant + delaiEssai(tentatives)),
        },
      });
      echecs++;
      continue;
    }
    // L'email est parti : une erreur d'écriture ici ne doit pas le faire renvoyer en double.
    try {
      await db.fileMessage.update({ where: { id: m.id }, data: { statut: "envoye", envoyeLe: new Date(), erreur: null } });
    } catch (e) {
      console.error("File d'envoi : statut non enregistré après envoi", m.id, e);
    }
    envoyes++;
  }
  return { envoyes, echecs, quotaAtteint };
}
