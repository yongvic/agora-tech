// Reçoit les messages du numéro Agora Tech et les transmet au site. La session reste dans /app/session.
import makeWASocket, { DisconnectReason, useMultiFileAuthState as chargerSessionBaileys } from "@whiskeysockets/baileys";
import { unlink } from "node:fs/promises";
import pino from "pino";
import QRCode from "qrcode";
import qrcode from "qrcode-terminal";

const secret = process.env.WHATSAPP_SECRET;
const site = (process.env.AGORA_URL || "http://host.docker.internal:3100").replace(/\/$/, "");
if (!secret) {
  console.error("WHATSAPP_SECRET manquant.");
  process.exit(1);
}

const logger = pino({ level: "warn" });
const session = "/app/session";
const qrFichier = `${session}/qr.png`;
const vus = new Set();
const chaines = new Map();
let generation = 0;

function dejaVu(id) {
  if (!id || vus.has(id)) return true;
  vus.add(id);
  if (vus.size > 500) vus.delete(vus.values().next().value);
  return false;
}

function enfiler(cle, travail) {
  const precedent = chaines.get(cle) ?? Promise.resolve();
  const suivant = precedent.then(travail, travail);
  chaines.set(cle, suivant);
  suivant.finally(() => {
    if (chaines.get(cle) === suivant) chaines.delete(cle);
  });
}

function chiffresJid(jid) {
  if (!jid || !jid.endsWith("@s.whatsapp.net")) return null;
  const n = jid.split("@")[0].split(":")[0].replace(/\D/g, "");
  return n.length >= 8 && n.length <= 15 ? n : null;
}

async function numeroDe(sock, message) {
  const cles = [message.key.remoteJidAlt, message.key.participantAlt, message.key.remoteJid, message.key.participant];
  for (const jid of cles) {
    const n = chiffresJid(jid);
    if (n) return n;
  }
  const lid = cles.find((j) => typeof j === "string" && j.endsWith("@lid"));
  if (!lid) return null;
  try {
    const pn = await sock.signalRepository?.lidMapping?.getPNForLID?.(lid);
    return chiffresJid(pn);
  } catch {
    return null;
  }
}

function contenu(message) {
  let msg = message.message;
  if (!msg) return null;
  msg = msg.ephemeralMessage?.message || msg.viewOnceMessage?.message || msg;
  if (msg.audioMessage) return { vocal: true, texte: "" };
  const texte = msg.conversation || msg.extendedTextMessage?.text || msg.imageMessage?.caption || "";
  return { vocal: false, texte: String(texte) };
}

async function reponsesDuSite(de, texte) {
  const reponse = await fetch(`${site}/api/whatsapp`, {
    method: "POST",
    headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
    body: JSON.stringify({ de, texte }),
    signal: AbortSignal.timeout(20_000),
  });
  const corps = await reponse.json().catch(() => null);
  if (corps && Array.isArray(corps.reponses) && corps.reponses.length) return corps.reponses.filter((t) => typeof t === "string");
  if (!reponse.ok) return ["Le service est indisponible. Réessaie dans un moment, ou réserve depuis le site."];
  return [];
}

async function connecter() {
  const moi = ++generation;
  const { state, saveCreds } = await chargerSessionBaileys(session);
  const sock = makeWASocket({ auth: state, logger });
  sock.ev.on("creds.update", saveCreds);
  sock.ev.on("connection.update", async (update) => {
    if (moi !== generation) return;
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      qrcode.generate(qr, { small: true });
      await QRCode.toFile(qrFichier, qr, { width: 480, margin: 1 });
      console.log("QR_PRET session/qr.png — WhatsApp, Appareils connectés, Connecter un appareil.");
    }
    if (connection === "open") {
      await unlink(qrFichier).catch(() => {});
      console.log("WHATSAPP_CONNECTE");
    }
    if (connection === "close") {
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code === DisconnectReason.loggedOut) {
        console.log("Session révoquée. Supprime le dossier session, puis relance pour un nouveau QR.");
        return;
      }
      console.log("Connexion coupée, nouvel essai.");
      setTimeout(() => {
        if (moi === generation) connecter();
      }, 3000);
    }
  });
  sock.ev.on("messages.upsert", ({ messages, type }) => {
    if (moi !== generation || type !== "notify") return;
    for (const message of messages) {
      const jid = message.key.remoteJid;
      if (!jid || message.key.fromMe || jid.endsWith("@g.us") || jid.endsWith("@broadcast") || jid.endsWith("@newsletter")) continue;
      if (dejaVu(message.key.id)) continue;
      const ts = Number(message.messageTimestamp || 0) * 1000;
      if (ts && Date.now() - ts > 2 * 60 * 1000) continue;
      enfiler(jid, () => repondre(sock, message, jid));
    }
  });
}

async function repondre(sock, message, jid) {
  const corps = contenu(message);
  let textes;
  if (!corps) return;
  if (corps.vocal) {
    textes = ["Envoie un message texte : je ne lis pas les vocaux pour une demande de salle."];
  } else if (!corps.texte.trim()) {
    textes = ["Envoie un message texte."];
  } else {
    const de = await numeroDe(sock, message);
    if (!de) {
      textes = ["Je ne vois pas le numéro de ce compte WhatsApp. Écris depuis le téléphone enregistré dans ton passeport Agora Tech."];
    } else {
      try {
        textes = await reponsesDuSite(de, corps.texte);
      } catch (e) {
        console.error("Site injoignable :", e instanceof Error ? e.message : e);
        textes = ["Le site Agora Tech ne répond pas. Réessaie dans un moment, ou réserve depuis ton espace."];
      }
    }
  }
  for (const texte of textes) await sock.sendMessage(jid, { text: texte });
}

connecter();
