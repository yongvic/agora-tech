import "server-only";
import { iaActive } from "@/lib/ia/gemini";
import { redigerIntroLettre } from "@/lib/ia/redaction";
import { db } from "@/lib/db";
import { deposer, envoyerApres, PRIORITE } from "@/lib/canaux/envoi";
import { lienDesabonnement, lienDesabonnementUnClic } from "@/lib/canaux/notifications";
import { jourLong, plage, STATUTS_ORGANISATRICE } from "@/lib/evenements";
import { origineSite } from "@/lib/site";

// Lettre d'info hebdomadaire (série 14) : le portail prépare le brouillon, l'IFT corrige et valide.
const JOUR = 86_400_000;
export const lundiDe = (ms: number) => {
  const jour = Math.floor(ms / JOUR) * JOUR;
  const decalage = (new Date(jour).getUTCDay() + 6) % 7; // lundi = 0
  return jour - decalage * JOUR;
};

export async function contenuAuto(lundi: number) {
  const origine = origineSite();
  const [evenements, nouvelles, opportunites] = await Promise.all([
    db.evenement.findMany({
      where: { statut: "publie", communaute: { statut: { in: STATUTS_ORGANISATRICE } }, debut: { gte: new Date(lundi), lt: new Date(lundi + 14 * JOUR) } },
      orderBy: { debut: "asc" },
      select: { titre: true, slug: true, debut: true, fin: true, communaute: { select: { nom: true } } },
    }),
    db.communaute.findMany({ where: { statut: "validee", valideeLe: { gte: new Date(lundi - 7 * JOUR) } }, select: { nom: true, slug: true } }),
    // Opportunités publiées depuis la dernière lettre et encore ouvertes.
    db.opportunite.findMany({
      where: { statut: "publiee", createdAt: { gte: new Date(lundi - 7 * JOUR) }, OR: [{ dateLimite: null }, { dateLimite: { gte: new Date(lundi) } }] },
      orderBy: { dateLimite: { sort: "asc", nulls: "last" } },
      select: { titre: true, slug: true, dateLimite: true },
    }),
  ]);
  const lignes = ["Bonjour,", "", "Voici les rendez-vous tech des deux prochaines semaines à l'Institut français du Togo."];
  if (evenements.length) {
    lignes.push("", "À L'AGENDA");
    for (const e of evenements) lignes.push(`• ${jourLong(e.debut)}, ${plage(e.debut, e.fin)} : ${e.titre} (${e.communaute.nom})`, `  ${origine}/evenements/${e.slug}`);
  } else {
    lignes.push("", "Pas encore d'événement publié pour ces deux semaines : l'agenda se remplit au fil des jours.");
  }
  if (nouvelles.length) {
    lignes.push("", "NOUVELLES COMMUNAUTÉS");
    for (const c of nouvelles) lignes.push(`• ${c.nom} : ${origine}/communautes/${c.slug}`);
  }
  if (opportunites.length) {
    lignes.push("", "OPPORTUNITÉS");
    for (const o of opportunites) lignes.push(`• ${o.titre}${o.dateLimite ? ` (jusqu'au ${jourLong(o.dateLimite)})` : ""} : ${origine}/opportunites/${o.slug}`);
  }
  lignes.push("", `Tout l'agenda : ${origine}/agenda`, "", "À bientôt à l'IFT !");
  return { sujet: `Agora Tech : les rendez-vous de la semaine du ${jourLong(new Date(lundi))}`, contenu: lignes.join("\n") };
}

// Crée le brouillon de la semaine s'il n'existe pas encore.
export async function preparerLettre(maintenant: number) {
  const lundi = lundiDe(maintenant);
  const existe = await db.lettreInfo.findUnique({ where: { semaine: new Date(lundi) }, select: { id: true } });
  if (existe) return false;
  const { sujet, contenu } = await contenuAuto(lundi);
  await db.lettreInfo.create({ data: { semaine: new Date(lundi), sujet, contenu: (await avecIntroIA(contenu)) ?? contenu } });
  return true;
}

// Le deuxième paragraphe (après « Bonjour, ») est l'accroche : l'IA la réécrit à partir du contenu de la
// semaine. null si l'IA est absente ou ne répond pas (le brouillon garde alors l'accroche standard).
export async function avecIntroIA(contenu: string) {
  if (!iaActive) return null;
  const paragraphes = contenu.split(/\n{2,}/);
  if (paragraphes.length < 3) return null;
  const intro = await redigerIntroLettre(paragraphes.slice(2).join("\n\n"));
  if (!intro) return null;
  paragraphes[1] = intro.replace(/\n+/g, " ");
  return paragraphes.join("\n\n");
}

// Envoi aux abonnés (accord donné dans le passeport), avec un lien de désabonnement dans chaque email.
export async function envoyerLettre(id: string, adminId: string) {
  const lettre = await db.lettreInfo.findUnique({ where: { id } });
  if (!lettre || lettre.statut === "envoyee") return 0;
  const abonnes = await db.user.findMany({ where: { lettreInfo: true, emailVerified: true }, select: { id: true, email: true } });
  const n = await deposer(
    abonnes.map((u) => ({
      cle: `lettre:${lettre.id}:${u.id}`,
      destinataire: u.email,
      contenu: {
        sujet: lettre.sujet,
        titre: lettre.sujet,
        paragraphes: lettre.contenu.split(/\n{2,}/),
        bouton: { texte: "Voir l'agenda", url: `${origineSite()}/agenda` },
        piedDePage: "Tu reçois cette lettre car tu l'as demandée dans ton passeport Agora Tech.",
        desabonnement: lienDesabonnement(u.id),
      },
      priorite: PRIORITE.lettre,
      desabonnement: lienDesabonnementUnClic(u.id),
    })),
  );
  await db.lettreInfo.update({ where: { id }, data: { statut: "envoyee", envoyeeLe: new Date(), valideePar: adminId } });
  envoyerApres();
  return n;
}
