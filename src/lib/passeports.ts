import "server-only";
import { randomBytes } from "node:crypto";
import QRCode from "qrcode";
import { db } from "@/lib/db";

// Données d'impact du passeport (série 6). Les valeurs stockées sont les clés.
export const GENRES = { femme: "Femme", homme: "Homme", autre: "Autre", non_precise: "Je préfère ne pas répondre" } as const;
export const TRANCHES_AGE = { moins_18: "Moins de 18 ans", "18_24": "18 à 24 ans", "25_30": "25 à 30 ans", plus_30: "Plus de 30 ans" } as const;
export const STATUTS = {
  eleve: "Élève",
  etudiant: "Étudiant·e",
  emploi: "En emploi",
  recherche: "En recherche d'emploi",
  entrepreneur: "Entrepreneur·e",
} as const;

// Préfixe des QR d'Agora Tech : un QR d'une autre origine est refusé tout de suite au scan.
export const PREFIXE_QR = "AGORA:";

const nouveauJeton = () => randomBytes(18).toString("base64url");

// Le passeport existe dès la création du compte ; cette fonction le crée au besoin pour les comptes plus anciens.
export async function assurerPasseport(userId: string, origine: "en_ligne" | "express_sur_place" = "en_ligne") {
  return db.passeport.upsert({
    where: { userId },
    create: { userId, qrToken: nouveauJeton(), origine },
    update: {},
  });
}

// Nouveau QR (si une capture d'écran a circulé, par exemple) : l'ancien ne fonctionne plus.
export async function renouvelerJeton(userId: string) {
  return db.passeport.update({ where: { userId }, data: { qrToken: nouveauJeton() } });
}

export async function qrSvg(jeton: string) {
  return QRCode.toString(`${PREFIXE_QR}${jeton}`, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#14213d", light: "#ffffff" } });
}

export const numeroPasseport = (id: string) => `AT-${id.slice(-6).toUpperCase()}`;
