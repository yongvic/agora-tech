import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { THEMES } from "@/lib/communautes";
import { db } from "@/lib/db";
import { STATUTS_ORGANISATRICE } from "@/lib/evenements";

// Recherche globale (série 7) : communautés, événements et opportunités publics, sans service en plus.
// Comparaison insensible à la casse ; chaque mot doit apparaître (dans le titre, le texte ou les thèmes).
export async function rechercher(requete: string) {
  "use cache";
  cacheTag("communautes", "evenements", "opportunites");
  cacheLife("minutes");
  const mots = requete
    .trim()
    .split(/\s+/)
    .filter((m) => m.length >= 2)
    .slice(0, 5);
  if (mots.length === 0) return { communautes: [], evenements: [], opportunites: [] };
  // Un mot qui correspond à un thème (« ia » → « IA ») cherche aussi dans les thèmes.
  const theme = (m: string) => THEMES.find((t) => t.toLowerCase() === m.toLowerCase()) ?? "";

  const [communautes, evenements, opportunites] = await Promise.all([
    db.communaute.findMany({
      where: {
        statut: "validee",
        AND: mots.map((m) => ({
          OR: [{ nom: { contains: m, mode: "insensitive" as const } }, { description: { contains: m, mode: "insensitive" as const } }, { themes: { has: theme(m) } }],
        })),
      },
      take: 12,
      select: { slug: true, nom: true, description: true, themes: true },
    }),
    db.evenement.findMany({
      where: {
        statut: "publie",
        communaute: { statut: { in: STATUTS_ORGANISATRICE } },
        AND: mots.map((m) => ({
          OR: [
            { titre: { contains: m, mode: "insensitive" as const } },
            { description: { contains: m, mode: "insensitive" as const } },
            { communaute: { nom: { contains: m, mode: "insensitive" as const } } },
            { themes: { has: theme(m) } },
          ],
        })),
      },
      orderBy: { debut: "desc" },
      take: 20,
      select: {
        slug: true,
        titre: true,
        format: true,
        debut: true,
        fin: true,
        capacite: true,
        salle: { select: { nom: true } },
        communaute: { select: { nom: true } },
        _count: { select: { inscriptions: { where: { statut: "inscrit" } } } },
      },
    }),
    db.opportunite.findMany({
      where: {
        statut: "publiee",
        AND: mots.map((m) => ({ OR: [{ titre: { contains: m, mode: "insensitive" as const } }, { description: { contains: m, mode: "insensitive" as const } }, { themes: { has: theme(m) } }] })),
      },
      orderBy: { createdAt: "desc" },
      take: 12,
      select: { slug: true, titre: true, type: true, description: true, themes: true, dateLimite: true, partenaire: { select: { nom: true } } },
    }),
  ]);
  return { communautes, evenements, opportunites };
}
