import "server-only";
import { randomBytes } from "node:crypto";
import { cacheTag } from "next/cache";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { jourLong, plage, tagEvenement, TAG_EVENEMENTS } from "@/lib/evenements";

export const TYPES_MEDIA = { photos: "Album photos", slides: "Présentation", replay: "Replay vidéo", code: "Code source", autre: "Autre lien" } as const;
export const CRITERES = { noteContenu: "Contenu", noteOrganisation: "Organisation", noteIntervenants: "Intervenants", noteLieu: "Lieu" } as const;

const JOUR = 86_400_000;
export const DELAI_AVIS_JOURS = 30;

// Avis vérifié : la personne était présente (check-in), l'événement est terminé, depuis moins de 30 jours.
export async function droitAvis(userId: string, evenementId: string) {
  const [presence, ev] = await Promise.all([
    db.presence.findUnique({ where: { evenementId_userId: { evenementId, userId } }, select: { id: true } }),
    db.evenement.findUnique({ where: { id: evenementId }, select: { fin: true, statut: true } }),
  ]);
  if (!presence || !ev || ev.statut !== "publie") return false;
  const ecart = Date.now() - ev.fin.getTime();
  return ecart > 0 && ecart < DELAI_AVIS_JOURS * JOUR;
}

// Tout ce qu'un visiteur voit après l'événement (lecture en cache, vidée à chaque publication ou avis).
export async function apresPublic(evenementId: string, slug: string) {
  "use cache";
  cacheTag(TAG_EVENEMENTS, tagEvenement(slug));
  const [compteRendu, medias, avis, presents] = await Promise.all([
    db.compteRendu.findFirst({ where: { evenementId, publie: true }, select: { contenu: true, publieLe: true } }),
    db.media.findMany({ where: { evenementId }, orderBy: { ajouteLe: "asc" }, select: { id: true, type: true, titre: true, url: true } }),
    db.avis.findMany({
      where: { evenementId, masque: false },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        note: true,
        noteContenu: true,
        noteOrganisation: true,
        noteIntervenants: true,
        noteLieu: true,
        commentaire: true,
        recommande: true,
        createdAt: true,
        user: { select: { name: true } },
      },
    }),
    db.presence.count({ where: { evenementId } }),
  ]);
  const moyenne = (vals: (number | null)[]) => {
    const v = vals.filter((x): x is number => typeof x === "number");
    return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
  };
  return {
    compteRendu,
    medias,
    presents,
    avis: avis.map((a) => ({ ...a, auteur: prenomInitiale(a.user.name) })),
    note: moyenne(avis.map((a) => a.note)),
    criteres: Object.fromEntries(Object.keys(CRITERES).map((k) => [k, moyenne(avis.map((a) => a[k as keyof typeof CRITERES]))])) as Record<
      keyof typeof CRITERES,
      number | null
    >,
    recommandent: avis.filter((a) => a.recommande === true).length,
  };
}

// « Kossi Amegah » -> « Kossi A. » : les avis publics ne montrent pas les noms complets.
export function prenomInitiale(nom: string) {
  const [prenom, ...reste] = nom.trim().split(/\s+/);
  return reste.length ? `${prenom} ${reste[reste.length - 1][0].toUpperCase()}.` : prenom;
}

// ---------- Attestations ----------

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans 0/O ni 1/I, pour un code lisible
function codeAttestation() {
  const octets = randomBytes(10);
  return [...octets].map((b) => ALPHABET[b % ALPHABET.length]).join("");
}

// L'attestation existe dès que la personne était présente et que l'événement est terminé.
export async function assurerAttestation(evenementId: string, userId: string) {
  const [presence, ev] = await Promise.all([
    db.presence.findUnique({ where: { evenementId_userId: { evenementId, userId } }, select: { id: true } }),
    db.evenement.findUnique({ where: { id: evenementId }, select: { fin: true, statut: true } }),
  ]);
  if (!presence || !ev || ev.statut !== "publie" || ev.fin.getTime() > Date.now()) return null;
  return db.attestation.upsert({
    where: { evenementId_userId: { evenementId, userId } },
    create: { evenementId, userId, code: codeAttestation() },
    update: {},
  });
}

export async function attestationParCode(code: string) {
  return db.attestation.findUnique({
    where: { code: code.toUpperCase() },
    select: {
      code: true,
      emiseLe: true,
      user: { select: { name: true } },
      evenement: { select: { titre: true, format: true, statut: true, debut: true, fin: true, salle: { select: { nom: true } }, communaute: { select: { nom: true } } } },
    },
  });
}

const encre = rgb(0x14 / 255, 0x21 / 255, 0x3d / 255);
const laterite = rgb(0xc2 / 255, 0x41 / 255, 0x0c / 255);
const gris = rgb(0x5b / 255, 0x64 / 255, 0x76 / 255);

// Les polices de base des PDF ne connaissent pas certaines lettres (éwé : ɖ ɛ ɔ ŋ ƒ ʋ ɣ...).
// On les remplace par la lettre latine la plus proche plutôt que de faire échouer l'attestation.
const EQUIVALENTS: Record<string, string> = { ɖ: "d", Ɖ: "D", ɛ: "e", Ɛ: "E", ɔ: "o", Ɔ: "O", ŋ: "n", Ŋ: "N", ƒ: "f", Ƒ: "F", ʋ: "v", Ʋ: "V", ɣ: "g", Ɣ: "G", " ": " ", " ": " " };
type Police = Awaited<ReturnType<PDFDocument["embedFont"]>>;
function pourPdf(texte: string, police: Police) {
  return [...texte]
    .map((c) => {
      const essai = EQUIVALENTS[c] ?? c;
      try {
        police.encodeText(essai);
        return essai;
      } catch {
        const base = essai.normalize("NFD").replace(/[̀-ͯ]/g, "");
        try {
          police.encodeText(base);
          return base;
        } catch {
          return "?";
        }
      }
    })
    .join("");
}

// PDF A4 paysage, aux couleurs d'Agora Tech, avec un QR qui renvoie à la page de vérification.
export async function pdfAttestation(a: NonNullable<Awaited<ReturnType<typeof attestationParCode>>>, urlVerification: string) {
  const doc = await PDFDocument.create();
  doc.setTitle(`Attestation de participation ${a.code}`);
  doc.setAuthor("Agora Tech · Institut français du Togo");
  const page = doc.addPage([842, 595]);
  const gras = await doc.embedFont(StandardFonts.HelveticaBold);
  const normal = await doc.embedFont(StandardFonts.Helvetica);
  const { width, height } = page.getSize();

  page.drawRectangle({ x: 0, y: height - 10, width, height: 10, color: laterite });
  page.drawRectangle({ x: 28, y: 28, width: width - 56, height: height - 66, borderColor: rgb(0.89, 0.86, 0.81), borderWidth: 1.5 });
  page.drawText("AGORA.TECH", { x: 60, y: height - 80, size: 20, font: gras, color: encre });
  page.drawText("avec l'Institut français du Togo", { x: 60, y: height - 98, size: 10, font: normal, color: gris });

  page.drawText("ATTESTATION DE PARTICIPATION", { x: 60, y: height - 170, size: 26, font: gras, color: laterite });
  page.drawText("Nous attestons que", { x: 60, y: height - 215, size: 13, font: normal, color: gris });
  page.drawText(pourPdf(a.user.name.toUpperCase(), gras), { x: 60, y: height - 255, size: 30, font: gras, color: encre });
  page.drawText("a participé à l'événement", { x: 60, y: height - 290, size: 13, font: normal, color: gris });
  const titre = a.evenement.titre.length > 60 ? `${a.evenement.titre.slice(0, 57)}...` : a.evenement.titre;
  page.drawText(pourPdf(titre, gras), { x: 60, y: height - 322, size: 19, font: gras, color: encre });
  const lignes = [
    `${a.evenement.format} organisé par ${a.evenement.communaute.nom}`,
    `${jourLong(a.evenement.debut)}, ${plage(a.evenement.debut, a.evenement.fin)}`,
    `${a.evenement.salle?.nom ?? "Institut français du Togo"}, Institut français du Togo, Lomé`,
  ];
  lignes.forEach((l, i) => page.drawText(pourPdf(l, normal), { x: 60, y: height - 352 - i * 18, size: 11.5, font: normal, color: encre }));

  page.drawText(`Code de vérification : ${a.code}`, { x: 60, y: 70, size: 10, font: gras, color: encre });
  page.drawText(pourPdf(`Vérifiable sur ${urlVerification}`, normal), { x: 60, y: 54, size: 9, font: normal, color: gris });

  const png = await QRCode.toBuffer(urlVerification, { margin: 1, width: 300, color: { dark: "#14213d", light: "#ffffff" } });
  const image = await doc.embedPng(png);
  page.drawImage(image, { x: width - 60 - 130, y: 50, width: 130, height: 130 });
  return doc.save();
}
