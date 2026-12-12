import { db } from "@/lib/db";
import { STATUTS_ORGANISATRICE } from "@/lib/evenements";
import { calendrier } from "@/lib/ical";
import { origineSite } from "@/lib/site";

// Flux d'abonnement : tout l'agenda (30 derniers jours et à venir), mis à jour par l'application d'agenda.
// Paramètre facultatif ?communaute=<slug> pour ne suivre qu'une communauté.
export async function GET(requete: Request) {
  const slug = new URL(requete.url).searchParams.get("communaute");
  const evenements = await db.evenement.findMany({
    where: {
      statut: { in: ["publie", "annule"] },
      fin: { gte: new Date(Date.now() - 30 * 24 * 3600_000) },
      communaute: { statut: { in: STATUTS_ORGANISATRICE }, ...(slug ? { slug: slug.slice(0, 120) } : {}) },
    },
    orderBy: { debut: "asc" },
    take: 300,
    select: { slug: true, titre: true, description: true, debut: true, fin: true, statut: true, updatedAt: true, salle: { select: { nom: true } } },
  });
  const corps = calendrier(
    evenements.map((e) => ({ ...e, maj: e.updatedAt, lieu: `${e.salle?.nom ? `${e.salle.nom}, ` : ""}Institut français du Togo, Lomé` })),
    origineSite(),
    "Agora Tech : agenda tech de l'IFT",
  );
  return new Response(corps, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "public, max-age=900" } });
}
