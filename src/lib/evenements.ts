import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/db";
import { slugifier } from "@/lib/communautes";
import type { Prisma, StatutCommunaute } from "@/generated/prisma/client";

export const FORMATS = ["Atelier", "Conférence", "Meetup", "Hackathon", "Formation", "Table ronde", "Projection", "Autre"] as const;

export const TAG_EVENEMENTS = "evenements";

// Communautés dont les événements publiés restent visibles et ouverts : une communauté suspendue garde
// les événements que l'IFT n'a pas annulés à la suspension (décision du 10/12).
export const STATUTS_ORGANISATRICE: StatutCommunaute[] = ["validee", "suspendue"];
export const tagEvenement = (slug: string) => `evenement:${slug}`;

// ---------- Dates : Lomé est à UTC+0 toute l'année ----------

export const FUSEAU = "Africa/Lome";

// « 2027-01-09T14:00 » (champ datetime-local, heure de Lomé) -> Date UTC
export function lireDateLocale(valeur: unknown): Date | null {
  if (typeof valeur !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valeur)) return null;
  const d = new Date(`${valeur}:00Z`);
  // Refuse les dates impossibles (30 février...) que JavaScript décalerait au jour suivant.
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 16) !== valeur ? null : d;
}

// Date -> « 2027-01-09T14:00 » pour pré-remplir un champ datetime-local
export function versDateLocale(d: Date | null | undefined) {
  return d ? d.toISOString().slice(0, 16) : "";
}

export const numeroDemande = (n: number) => `#AT-${String(n).padStart(4, "0")}`;

// ---------- Conflits de salle ----------

// Demandes validées qui occupent la salle sur le créneau [debut, fin[ (montage compris).
export async function conflitsSalle(
  salleId: string,
  debut: Date,
  fin: Date,
  exclureDemandeId?: string,
  client: Prisma.TransactionClient = db,
) {
  return client.demandeSalle.findMany({
    where: {
      salleId,
      statut: "validee",
      ...(exclureDemandeId ? { id: { not: exclureDemandeId } } : {}),
      fin: { gt: debut },
      OR: [{ montageDebut: { lt: fin } }, { montageDebut: null, debut: { lt: fin } }],
    },
    select: { id: true, numero: true, titre: true, debut: true, fin: true, montageDebut: true, communaute: { select: { nom: true } } },
    orderBy: { debut: "asc" },
  });
}

// Occupation d'une salle sur une journée (planning du jour).
export async function occupationJour(salleIds: string[], jour: Date) {
  const debutJour = new Date(Date.UTC(jour.getUTCFullYear(), jour.getUTCMonth(), jour.getUTCDate()));
  const finJour = new Date(debutJour.getTime() + 24 * 3600_000);
  return db.demandeSalle.findMany({
    where: { salleId: { in: salleIds }, statut: { in: ["validee", "en_attente", "contre_proposition"] }, debut: { lt: finJour }, fin: { gt: debutJour } },
    select: { id: true, salleId: true, numero: true, titre: true, debut: true, fin: true, montageDebut: true, statut: true },
    orderBy: { debut: "asc" },
  });
}

export async function slugEvenementLibre(titre: string, debut: Date, tx: Prisma.TransactionClient = db) {
  const base = `${slugifier(titre).slice(0, 50)}-${debut.toISOString().slice(0, 10)}`;
  const pris = new Set((await tx.evenement.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } })).map((e) => e.slug));
  if (!pris.has(base)) return base;
  let n = 2;
  while (pris.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

// ---------- Lectures publiques en cache (vidées par updateTag à chaque publication ou modification) ----------

const champsCarte = {
  id: true,
  slug: true,
  titre: true,
  format: true,
  themes: true,
  debut: true,
  fin: true,
  capacite: true,
  statut: true,
  affiche: true,
  salle: { select: { nom: true } },
  communaute: { select: { nom: true, slug: true, statut: true, logo: true, couleurAccent: true } },
} as const;

// Événements publiés à partir d'une date donnée (arrondie à l'heure, pour que le cache reste utile).
export async function evenementsAVenir(depuisHeure: string, limite = 50) {
  "use cache";
  cacheTag(TAG_EVENEMENTS);
  cacheLife("minutes");
  return db.evenement.findMany({
    where: { statut: "publie", fin: { gte: new Date(depuisHeure) }, communaute: { statut: { in: STATUTS_ORGANISATRICE } } },
    orderBy: { debut: "asc" },
    take: limite,
    select: { ...champsCarte, _count: { select: { inscriptions: { where: { statut: "inscrit" } } } } },
  });
}

// Événements publiés d'un mois (vue calendrier), passés compris.
export async function evenementsDuMois(annee: number, mois: number) {
  "use cache";
  cacheTag(TAG_EVENEMENTS);
  return db.evenement.findMany({
    where: { statut: "publie", communaute: { statut: { in: STATUTS_ORGANISATRICE } }, debut: { gte: new Date(Date.UTC(annee, mois, 1)), lt: new Date(Date.UTC(annee, mois + 1, 1)) } },
    orderBy: { debut: "asc" },
    select: { slug: true, titre: true, debut: true, fin: true, format: true, salle: { select: { nom: true } }, communaute: { select: { nom: true, slug: true, logo: true, couleurAccent: true } } },
  });
}

export async function evenementsCommunaute(communauteId: string) {
  "use cache";
  cacheTag(TAG_EVENEMENTS);
  return db.evenement.findMany({
    where: { communauteId, statut: "publie" },
    orderBy: { debut: "desc" },
    // Notes publiques (avis non masqués) : affichées en étoiles dans l'historique de la communauté.
    select: { ...champsCarte, avis: { where: { masque: false }, select: { note: true } }, _count: { select: { inscriptions: { where: { statut: "inscrit" } } } } },
  });
}

export async function evenementPublic(slug: string) {
  "use cache";
  cacheTag(TAG_EVENEMENTS, tagEvenement(slug));
  return db.evenement.findUnique({
    where: { slug },
    select: {
      ...champsCarte,
      description: true,
      titreEn: true,
      descriptionEn: true,
      communaute: { select: { nom: true, slug: true, statut: true, logo: true, couleurAccent: true } },
      _count: { select: { inscriptions: { where: { statut: "inscrit" } } } },
    },
  });
}

// ---------- Affichage ----------

const fmtJour = new Intl.DateTimeFormat("fr-FR", { timeZone: FUSEAU, weekday: "long", day: "numeric", month: "long", year: "numeric" });
const fmtJourCourt = new Intl.DateTimeFormat("fr-FR", { timeZone: FUSEAU, weekday: "short", day: "2-digit", month: "2-digit" });
const fmtHeure = new Intl.DateTimeFormat("fr-FR", { timeZone: FUSEAU, hour: "2-digit", minute: "2-digit" });
const fmtMois = new Intl.DateTimeFormat("fr-FR", { timeZone: FUSEAU, month: "short" });

export const jourLong = (d: Date) => fmtJour.format(d);
export const jourCourt = (d: Date) => fmtJourCourt.format(d);
export const heure = (d: Date) => fmtHeure.format(d).replace(":", " h ");
export const moisCourt = (d: Date) => fmtMois.format(d).replace(".", "");
export const jourDuMois = (d: Date) => d.getUTCDate();
export const plage = (debut: Date, fin: Date) => `${heure(debut)} à ${heure(fin)}`;

// Moment dit comme on le dit à voix haute : « En ce moment », « Aujourd'hui à 18 h 00 », « Demain à 9 h 00 »,
// sinon la date courte. Lomé = UTC : les jours se comparent en UTC.
export function momentRelatif(debut: Date, maintenant: number, fin?: Date) {
  if (debut.getTime() <= maintenant && (!fin || fin.getTime() > maintenant)) return "En ce moment";
  const jours = Math.floor(debut.getTime() / 86_400_000) - Math.floor(maintenant / 86_400_000);
  const jour = jours === 0 ? "Aujourd'hui" : jours === 1 ? "Demain" : jourCourt(debut);
  return `${jour} à ${heure(debut)}`;
}

// Heure actuelle (composants serveur rendus à chaque requête, après `await io()`).
export function maintenantMs() {
  return Date.now();
}
