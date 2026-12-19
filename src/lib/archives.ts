import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/db";
import { prenomInitiale } from "@/lib/apres";
import { STATUTS_ORGANISATRICE, TAG_EVENEMENTS } from "@/lib/evenements";
import { avisMarquants, resumeNotes } from "@/lib/archives-regles";

// Événements passés de tout le portail (page « Événements passés », 19/12), avec leurs notes publiques.
// Les avis masqués par la modération ne comptent pas. Lu en cache, vidé à chaque avis ou publication.
export async function evenementsPasses(avantHeure: string) {
  "use cache";
  cacheTag(TAG_EVENEMENTS);
  cacheLife("minutes");
  const lignes = await db.evenement.findMany({
    where: { statut: "publie", fin: { lt: new Date(avantHeure) }, communaute: { statut: { in: STATUTS_ORGANISATRICE } } },
    orderBy: { debut: "desc" },
    select: {
      id: true,
      slug: true,
      titre: true,
      format: true,
      themes: true,
      debut: true,
      fin: true,
      affiche: true,
      salle: { select: { nom: true } },
      communaute: { select: { nom: true, slug: true, couleurAccent: true } },
      avis: { where: { masque: false }, select: { note: true } },
      compteRendu: { select: { publie: true } },
      medias: { select: { type: true } },
      _count: { select: { presences: true, photos: true } },
    },
  });
  return lignes.map(({ avis, compteRendu, medias, _count, ...e }) => {
    const types = new Set(medias.map((m) => m.type));
    return {
      ...e,
      note: resumeNotes(avis.map((a) => a.note)),
      presents: _count.presences,
      contenus: {
        compteRendu: Boolean(compteRendu?.publie),
        photos: _count.photos > 0 || types.has("photos"),
        replay: types.has("replay"),
        slides: types.has("slides"),
      },
    };
  });
}

export type EvenementPasse = Awaited<ReturnType<typeof evenementsPasses>>[number];

// Quelques avis bien notés et commentés, pris parmi les événements passés affichés.
export async function avisMisEnAvant(evenementIds: string[]) {
  "use cache";
  cacheTag(TAG_EVENEMENTS);
  cacheLife("minutes");
  if (evenementIds.length === 0) return [];
  const avis = await db.avis.findMany({
    where: { masque: false, note: { gte: 4 }, commentaire: { not: null }, evenementId: { in: evenementIds } },
    orderBy: { createdAt: "desc" },
    take: 60,
    select: { id: true, note: true, commentaire: true, evenementId: true, createdAt: true, user: { select: { name: true } }, evenement: { select: { slug: true, titre: true } } },
  });
  return avisMarquants(avis).map(({ user, ...a }) => ({ ...a, auteur: prenomInitiale(user.name) }));
}
