import "server-only";
import { db } from "@/lib/db";

// Indicateurs d'impact : toujours calculés à partir des présences réelles, jamais saisis.
// Seuls des chiffres agrégés sortent d'ici, aucune donnée nominative.

export type FiltresImpact = { annee: number; communauteId?: string; theme?: string };

export const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

export const LIBELLE_TRANCHE: Record<string, string> = {
  moins_18: "Moins de 18 ans",
  "18_24": "18 à 24 ans",
  "25_30": "25 à 30 ans",
  plus_30: "Plus de 30 ans",
};
export const LIBELLE_STATUT: Record<string, string> = {
  eleve: "Élève",
  etudiant: "Étudiant·e",
  emploi: "En emploi",
  recherche: "En recherche",
  entrepreneur: "Entrepreneur·e",
};

// Moyenne bayésienne : une note sur peu d'avis est tirée vers la moyenne générale.
const POIDS_PRIOR = 5;
export function noteBayesienne(somme: number, nombre: number, moyenneGenerale: number) {
  if (nombre === 0) return null;
  return (somme + POIDS_PRIOR * moyenneGenerale) / (nombre + POIDS_PRIOR);
}

export function bornesAnnee(annee: number) {
  // Lomé est en UTC toute l'année.
  return { debut: new Date(Date.UTC(annee, 0, 1)), fin: new Date(Date.UTC(annee + 1, 0, 1)) };
}

export async function anneesDisponibles(anneeCourante: number) {
  const premier = await db.evenement.findFirst({ orderBy: { debut: "asc" }, select: { debut: true } });
  const depuis = Math.min(premier?.debut.getUTCFullYear() ?? anneeCourante, anneeCourante);
  return Array.from({ length: anneeCourante - depuis + 1 }, (_, i) => anneeCourante - i);
}

function repartition(valeurs: (string | null | undefined)[], cles: string[]) {
  const compte = Object.fromEntries(cles.map((c) => [c, 0])) as Record<string, number>;
  let nonRenseigne = 0;
  for (const v of valeurs) {
    if (v && v in compte) compte[v]++;
    else nonRenseigne++;
  }
  return { compte, nonRenseigne };
}

export async function calculerImpact({ annee, communauteId, theme }: FiltresImpact, maintenant: number) {
  const { debut, fin } = bornesAnnee(annee);
  const evenements = await db.evenement.findMany({
    where: {
      statut: "publie",
      debut: { gte: debut, lt: fin },
      ...(communauteId ? { communauteId } : {}),
      ...(theme ? { themes: { has: theme } } : {}),
    },
    select: {
      id: true,
      debut: true,
      fin: true,
      communaute: { select: { id: true, nom: true, slug: true } },
      presences: { select: { userId: true, mode: true, user: { select: { emailVerified: true, passeport: { select: { genre: true, trancheAge: true, statut: true } } } } } },
      _count: { select: { inscriptions: { where: { statut: "inscrit" } } } },
      avis: { where: { masque: false }, select: { note: true } },
    },
  });

  const presencesParPersonne = new Map<string, number>();
  const profils = new Map<string, { genre?: string | null; trancheAge?: string | null; statut?: string | null }>();
  const participantsParMois = Array.from({ length: 12 }, () => new Set<string>());
  const evenementsParMois = Array(12).fill(0) as number[];
  const parCommunaute = new Map<string, { nom: string; slug: string; evenements: number; participants: Set<string>; somme: number; avis: number }>();
  let presences = 0;
  // Présences saisies en express par l'organisateur et pas encore confirmées par la personne : montrées à part.
  let expressNonConfirmees = 0;
  let inscrits = 0;
  let presencesTerminees = 0;
  let sommeNotes = 0;
  let nombreAvis = 0;

  for (const ev of evenements) {
    const mois = ev.debut.getUTCMonth();
    evenementsParMois[mois]++;
    // Taux de présence : seulement les événements déjà terminés (les inscrits à venir ne sont pas encore « absents »).
    if (ev.fin.getTime() <= maintenant) {
      inscrits += ev._count.inscriptions;
      presencesTerminees += ev.presences.length;
    }
    const c = parCommunaute.get(ev.communaute.id) ?? { nom: ev.communaute.nom, slug: ev.communaute.slug, evenements: 0, participants: new Set(), somme: 0, avis: 0 };
    c.evenements++;
    for (const p of ev.presences) {
      presences++;
      if (p.mode === "express" && !p.user.emailVerified) expressNonConfirmees++;
      presencesParPersonne.set(p.userId, (presencesParPersonne.get(p.userId) ?? 0) + 1);
      profils.set(p.userId, p.user.passeport ?? {});
      participantsParMois[mois].add(p.userId);
      c.participants.add(p.userId);
    }
    for (const a of ev.avis) {
      sommeNotes += a.note;
      nombreAvis++;
      c.somme += a.note;
      c.avis++;
    }
    parCommunaute.set(ev.communaute.id, c);
  }

  const uniques = presencesParPersonne.size;
  const fideles = [...presencesParPersonne.values()].filter((n) => n >= 2).length;
  const liste = [...profils.values()];
  const genres = repartition(liste.map((p) => p.genre), ["femme", "homme", "autre", "non_precise"]);
  // La part de femmes se calcule sur les personnes qui ont indiqué leur genre.
  const genreConnu = genres.compte.femme + genres.compte.homme + genres.compte.autre;
  const moyenne = nombreAvis ? sommeNotes / nombreAvis : null;

  return {
    annee,
    evenements: evenements.length,
    communautesActives: parCommunaute.size,
    participantsUniques: uniques,
    presences,
    expressNonConfirmees,
    tauxRetour: uniques ? fideles / uniques : null,
    partFemmes: genreConnu ? genres.compte.femme / genreConnu : null,
    genreConnu,
    tauxPresence: inscrits ? Math.min(1, presencesTerminees / inscrits) : null,
    noteMoyenne: moyenne,
    nombreAvis,
    parMois: participantsParMois.map((s, i) => ({ mois: i, participants: s.size, evenements: evenementsParMois[i] })),
    tranches: repartition(liste.map((p) => p.trancheAge), Object.keys(LIBELLE_TRANCHE)),
    statuts: repartition(liste.map((p) => p.statut), Object.keys(LIBELLE_STATUT)),
    topCommunautes: [...parCommunaute.values()]
      .map((c) => ({
        nom: c.nom,
        slug: c.slug,
        evenements: c.evenements,
        participants: c.participants.size,
        note: moyenne === null ? null : noteBayesienne(c.somme, c.avis, moyenne),
        avis: c.avis,
      }))
      .sort((a, b) => b.participants - a.participants || b.evenements - a.evenements)
      .slice(0, 10),
  };
}

export type Impact = Awaited<ReturnType<typeof calculerImpact>>;

export const pourcent = (x: number | null) => (x === null ? "n.d." : `${Math.round(x * 100)} %`);
export const note = (x: number | null) => (x === null ? "n.d." : x.toFixed(1).replace(".", ","));
