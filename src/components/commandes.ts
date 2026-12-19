import "server-only";
import { NAV } from "@/app/admin/rubriques";
import type { GroupeEspace } from "@/components/navigation";
import type { Commande } from "@/components/palette";
import { communautesGerees } from "@/lib/communaute-active";
import { db } from "@/lib/db";

// Tout ce que la palette (Ctrl + K) propose à une personne connectée : ses rubriques, les pages
// publiques, et les actions du moment (check-in d'un événement en cours ou proche, réserver une salle…).
export async function commandesEspace(userId: string, groupes: GroupeEspace[]): Promise<Commande[]> {
  const commandes: Commande[] = groupes.flatMap((g) => g.liens.map((l) => ({ libelle: l.libelle, groupe: g.titre, href: l.href })));
  commandes.push({ libelle: "Afficher mon QR d'entrée", groupe: "Action", href: "/mon-espace/passeport", motsCles: "billet passeport entree" });

  const responsable = groupes.some((g) => g.titre === "Ma communauté");
  if (responsable) {
    const ids = (await communautesGerees(userId)).map((c) => c.id);
    const maintenant = Date.now();
    const proches = ids.length
      ? await db.evenement.findMany({
          where: { communauteId: { in: ids }, statut: "publie", fin: { gte: new Date(maintenant) }, debut: { lte: new Date(maintenant + 18 * 3600_000) } },
          orderBy: { debut: "asc" },
          take: 5,
          select: { slug: true, titre: true },
        })
      : [];
    for (const e of proches) commandes.push({ libelle: `Ouvrir le check-in : ${e.titre}`, groupe: "Action", href: `/communaute/checkin/${e.slug}`, motsCles: "checkin scanner presence" });
    commandes.push(
      { libelle: "Réserver une salle", groupe: "Action", href: "/communaute/demandes/nouvelle", motsCles: "demande creer evenement" },
      { libelle: "Accepter les membres en attente", groupe: "Action", href: "/communaute/membres?statut=en_attente", motsCles: "adhesion valider" },
      { libelle: "Faire un bilan d'événement", groupe: "Action", href: "/communaute/evenements?vue=bilans", motsCles: "compte rendu photos apres" },
      { libelle: "Modifier la présentation de la communauté", groupe: "Action", href: "/communaute/vitrine", motsCles: "description logo reseaux page publique" },
    );
  }
  if (groupes.some((g) => g.titre === "Admin IFT")) {
    for (const r of NAV) if (r.href) commandes.push({ libelle: r.libelle, groupe: "Admin IFT", href: r.href });
  }
  commandes.push(
    { libelle: "Agenda", groupe: "Site public", href: "/agenda" },
    { libelle: "Communautés", groupe: "Site public", href: "/communautes" },
    { libelle: "Opportunités", groupe: "Site public", href: "/opportunites" },
    { libelle: "Trophées", groupe: "Site public", href: "/trophees" },
    { libelle: "Lieux de l'IFT", groupe: "Site public", href: "/lieux" },
    { libelle: "Accueil du site", groupe: "Site public", href: "/" },
  );
  // Une adresse n'apparaît qu'une fois (la première l'emporte).
  const vues = new Set<string>();
  return commandes.filter((c) => !vues.has(c.href) && vues.add(c.href));
}
