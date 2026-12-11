import "server-only";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { LIBELLE_STATUT, LIBELLE_TRANCHE, MOIS_COURTS, note, pourcent, type Impact } from "@/lib/impact";
import { encre, gris, laterite, pourPdf } from "@/lib/pdf";

const pluriel = (n: number, un: string, plusieurs: string) => (n > 1 ? plusieurs : un);
const fond = rgb(0.98, 0.97, 0.95);
const trait = rgb(0.89, 0.86, 0.81);

// Rapport annuel A4 portrait : chiffres clés, participants par mois, profils, communautés les plus suivies.
export async function pdfRapportAnnuel(i: Impact, conventions: { actives: number; tenus: number; mesures: number }) {
  const doc = await PDFDocument.create();
  doc.setTitle(`Agora Tech : rapport d'impact ${i.annee}`);
  doc.setAuthor("Institut français du Togo");
  const gras = await doc.embedFont(StandardFonts.HelveticaBold);
  const normal = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([595, 842]);
  const { width, height } = page.getSize();
  const m = 48;
  const ecrire = (t: string, x: number, y: number, size: number, police = normal, color = encre) =>
    page.drawText(pourPdf(t, police), { x, y, size, font: police, color });

  page.drawRectangle({ x: 0, y: height - 150, width, height: 150, color: encre });
  ecrire("AGORA TECH  ·  INSTITUT FRANÇAIS DU TOGO", m, height - 50, 9, gras, rgb(1, 1, 1));
  ecrire(`Rapport d'impact ${i.annee}`, m, height - 95, 30, gras, rgb(1, 1, 1));
  ecrire("Communautés tech de Lomé accueillies à l'IFT", m, height - 120, 12, normal, rgb(0.85, 0.85, 0.85));

  // Chiffres clés, 3 par ligne.
  const tuiles: [string, string][] = [
    [String(i.evenements), pluriel(i.evenements, "événement", "événements")],
    [String(i.participantsUniques), pluriel(i.participantsUniques, "participant unique", "participants uniques")],
    [String(i.communautesActives), pluriel(i.communautesActives, "communauté active", "communautés actives")],
    [pourcent(i.tauxRetour), "taux de retour"],
    [pourcent(i.partFemmes), "part de femmes"],
    [note(i.noteMoyenne), `note moyenne (${i.nombreAvis} avis)`],
  ];
  const lt = (width - 2 * m - 2 * 12) / 3;
  tuiles.forEach(([v, l], k) => {
    const x = m + (k % 3) * (lt + 12);
    const y = height - 250 - Math.floor(k / 3) * 78;
    page.drawRectangle({ x, y, width: lt, height: 66, color: fond, borderColor: trait, borderWidth: 1 });
    ecrire(v, x + 12, y + 30, 24, gras, k === 1 ? laterite : encre);
    ecrire(l, x + 12, y + 12, 9, normal, gris);
  });

  // Participants par mois.
  let y = height - 370;
  ecrire("Participants par mois", m, y, 13, gras);
  const max = Math.max(1, ...i.parMois.map((p) => p.participants));
  const hMax = 90;
  const base = y - 20 - hMax;
  const pas = (width - 2 * m) / 12;
  page.drawLine({ start: { x: m, y: base }, end: { x: width - m, y: base }, thickness: 0.6, color: gris });
  i.parMois.forEach((p, k) => {
    const h = (p.participants / max) * hMax;
    const x = m + k * pas + pas * 0.25;
    if (h > 0) page.drawRectangle({ x, y: base, width: pas * 0.5, height: h, color: laterite });
    if (p.participants > 0) ecrire(String(p.participants), x, base + h + 4, 8, normal, gris);
    ecrire(MOIS_COURTS[k], m + k * pas + 4, base - 13, 8, normal, gris);
  });

  // Profils.
  y = base - 50;
  const col = (width - 2 * m) / 2;
  const listes: [string, Record<string, string>, Record<string, number>][] = [
    ["Tranches d'âge", LIBELLE_TRANCHE, i.tranches.compte],
    ["Situation", LIBELLE_STATUT, i.statuts.compte],
  ];
  listes.forEach(([titre, libelles, compte], c) => {
    const x = m + c * col;
    ecrire(titre, x, y, 13, gras);
    const total = Object.values(compte).reduce((s, v) => s + v, 0);
    Object.entries(libelles).forEach(([k, l], r) => {
      const ly = y - 22 - r * 17;
      ecrire(l, x, ly, 9.5);
      const part = total ? compte[k] / total : 0;
      if (part > 0) page.drawRectangle({ x: x + 105, y: ly - 1, width: 90 * part, height: 8, color: laterite });
      ecrire(`${compte[k]} · ${Math.round(part * 100)} %`, x + 200, ly, 8.5, normal, gris);
    });
  });

  // Communautés.
  y -= 115;
  ecrire("Communautés les plus suivies", m, y, 13, gras);
  i.topCommunautes.slice(0, 5).forEach((c, r) => {
    const ly = y - 22 - r * 15;
    ecrire(`${r + 1}. ${c.nom.length > 40 ? `${c.nom.slice(0, 39)}…` : c.nom}`, m, ly, 9.5);
    ecrire(`${c.evenements} év. · ${c.participants} ${pluriel(c.participants, "participant", "participants")} · note ${note(c.note)}`, m + 250, ly, 9, normal, gris);
  });

  y -= 22 + Math.max(1, Math.min(5, i.topCommunautes.length)) * 15 + 18;
  ecrire("Conventions", m, y, 13, gras);
  ecrire(
    `${conventions.actives} convention${conventions.actives > 1 ? "s" : ""} en cours · engagements mesurés atteints : ${conventions.tenus} sur ${conventions.mesures}`,
    m,
    y - 20,
    9.5,
  );

  page.drawLine({ start: { x: m, y: 52 }, end: { x: width - m, y: 52 }, thickness: 0.6, color: trait });
  ecrire(
    `Chiffres calculés à partir des présences enregistrées (QR, liste, express)${i.expressNonConfirmees ? `, dont ${i.expressNonConfirmees} passeport(s) express non confirmé(s)` : ""}. Aucune donnée nominative. Part de femmes sur les réponses renseignées.`,
    m,
    38,
    7.5,
    normal,
    gris,
  );
  return doc.save();
}
