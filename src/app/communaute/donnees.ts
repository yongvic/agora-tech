import "server-only";
import { communauteActive, communautesGerees } from "@/lib/communaute-active";
import { db } from "@/lib/db";
import { exigerRole } from "@/lib/session";

// Données communes aux pages de « Ma communauté » (refonte du 18/12) : chaque page montre la communauté
// active (sélecteur en haut quand la personne en gère plusieurs).

export const H = 3600_000;
export const J = 24 * H;

export const LIBELLE_STATUT_COMMUNAUTE = {
  validee: "Page publique en ligne",
  candidature: "Candidature en cours d'examen par l'IFT",
  refusee: "Candidature refusée",
  suspendue: "Suspendue par l'IFT : contacte l'IFT",
} as const;

export async function chargerEspace() {
  const { user, role } = await exigerRole("responsable", "admin_ift");
  const [communautes, active] = await Promise.all([communautesGerees(user.id), communauteActive(user.id)]);
  return { user, role, communautes, active };
}

// Événements publiés de la communauté, des 30 derniers jours à la suite, classés en trois listes.
export async function evenementsDe(communauteId: string, maintenant: number) {
  const evenements = await db.evenement.findMany({
    where: { communauteId, statut: "publie", fin: { gte: new Date(maintenant - 30 * J) } },
    orderBy: { debut: "asc" },
    select: {
      slug: true,
      titre: true,
      debut: true,
      fin: true,
      capacite: true,
      salle: { select: { nom: true } },
      demande: { select: { numero: true } },
      bilan: { select: { id: true } },
      _count: { select: { inscriptions: { where: { statut: "inscrit" } } } },
    },
  });
  return {
    // En cours, ou qui commence dans les 18 h : c'est le moment du check-in.
    enCoursOuProche: evenements.filter((e) => e.fin.getTime() >= maintenant && e.debut.getTime() <= maintenant + 18 * H),
    aVenir: evenements.filter((e) => e.debut.getTime() > maintenant + 18 * H),
    bilansAFaire: evenements.filter((e) => e.fin.getTime() < maintenant && !e.bilan),
    passes: evenements.filter((e) => e.fin.getTime() < maintenant && e.bilan).reverse(),
  };
}

export async function demandesDe(communauteId: string, maintenant: number) {
  const demandes = await db.demandeSalle.findMany({
    where: { communauteId },
    orderBy: { debut: "desc" },
    take: 40,
    select: { id: true, numero: true, titre: true, statut: true, debut: true, contreDebut: true, salle: { select: { nom: true } } },
  });
  return {
    contrePropositions: demandes.filter((d) => d.statut === "contre_proposition"),
    enExamen: demandes.filter((d) => d.statut === "en_attente"),
    validees: demandes.filter((d) => d.statut === "validee" && d.debut.getTime() >= maintenant).reverse(),
    // Ce qui est clos : refusé, annulé, ou validé et déjà passé.
    historique: demandes.filter((d) => d.statut === "refusee" || d.statut === "annulee" || (d.statut === "validee" && d.debut.getTime() < maintenant)),
  };
}

export type EvenementEspace = Awaited<ReturnType<typeof evenementsDe>>["aVenir"][number];
export type DemandeEspace = Awaited<ReturnType<typeof demandesDe>>["enExamen"][number];
