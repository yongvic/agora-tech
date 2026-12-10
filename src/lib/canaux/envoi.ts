import "server-only";
import { after } from "next/server";
import nodemailer, { type Transporter } from "nodemailer";
import { db } from "@/lib/db";
import { rendre, type Contenu } from "@/lib/canaux/gabarit";

// Emails envoyés par un compte Gmail (mot de passe d'application), série 14.
// Le module cache l'outil : passer plus tard à un autre service ne change que ce fichier.
export const emailActif = Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);

const MAX_TENTATIVES = 5;
const PAR_TOUR = 200; // Gmail limite à 500 emails par jour : un passage n'en envoie jamais plus de 200.

let transport: Transporter | null = null;
function transporteur() {
  transport ??= nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
  });
  return transport;
}

export type Message = { cle: string; destinataire: string; contenu: Contenu };

// Dépose des messages dans la file. Une clé déjà connue est ignorée : jamais deux fois le même message.
export async function deposer(messages: Message[]) {
  // Les domaines réservés (.test, .example, .invalid, .localhost) ne reçoivent jamais d'email : comptes de test.
  const valides = messages.filter((m) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.destinataire) && !/\.(test|example|invalid|localhost)$/i.test(m.destinataire));
  if (valides.length === 0) return 0;
  const r = await db.fileMessage.createMany({
    data: valides.map((m) => {
      const { sujet, html, texte } = rendre(m.contenu);
      return { cle: m.cle, destinataire: m.destinataire.toLowerCase(), sujet, html, texte };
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
  const tracer = async (data: { statut: string; erreur?: string; envoyeLe?: Date }) => {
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

// Envoie les messages en attente. Chaque message est « réservé » avant l'envoi : deux traitements
// lancés en même temps ne l'envoient jamais deux fois.
export async function traiterFile(limite = PAR_TOUR) {
  if (!emailActif) return { envoyes: 0, echecs: 0 };
  // Un envoi resté « en cours » plus de 10 minutes (fonction interrompue) est remis en attente.
  await db.fileMessage.updateMany({ where: { statut: "envoi", envoyeLe: { lt: new Date(Date.now() - 10 * 60_000) } }, data: { statut: "en_attente" } });
  const lot = await db.fileMessage.findMany({
    where: { statut: "en_attente", canal: "email" },
    orderBy: { createdAt: "asc" },
    take: limite,
    select: { id: true, destinataire: true, sujet: true, texte: true, html: true, tentatives: true },
  });
  let envoyes = 0;
  let echecs = 0;
  for (const m of lot) {
    const reserve = await db.fileMessage.updateMany({ where: { id: m.id, statut: "en_attente" }, data: { statut: "envoi", envoyeLe: new Date() } }); // heure de réservation
    if (reserve.count === 0) continue;
    try {
      await transporteur().sendMail({
        from: { name: "Agora Tech", address: process.env.GMAIL_USER! },
        to: m.destinataire,
        subject: m.sujet,
        text: m.texte,
        html: m.html ?? undefined,
      });
      await db.fileMessage.update({ where: { id: m.id }, data: { statut: "envoye", envoyeLe: new Date(), erreur: null } });
      envoyes++;
    } catch (e) {
      const tentatives = m.tentatives + 1;
      await db.fileMessage.update({
        where: { id: m.id },
        data: { statut: tentatives >= MAX_TENTATIVES ? "echec" : "en_attente", envoyeLe: null, tentatives, erreur: e instanceof Error ? e.message.slice(0, 500) : "Erreur inconnue" },
      });
      echecs++;
    }
  }
  return { envoyes, echecs };
}
