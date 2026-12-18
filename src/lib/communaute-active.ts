import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { db } from "@/lib/db";

// Communauté affichée dans « Ma communauté » quand une personne en gère plusieurs (refonte du 18/12) :
// une seule à la fois, choisie dans le sélecteur et retenue dans un cookie (sans valeur personnelle).
export const COOKIE_COMMUNAUTE = "agora_communaute";

export const communautesGerees = cache(async (userId: string) =>
  db.communaute.findMany({
    where: { responsables: { some: { userId } } },
    orderBy: { nom: "asc" },
    select: { id: true, slug: true, nom: true, statut: true },
  }),
);

// La communauté choisie si la personne la gère encore, sinon la première (ordre alphabétique).
export const communauteActive = cache(async (userId: string) => {
  const communautes = await communautesGerees(userId);
  const choisie = (await cookies()).get(COOKIE_COMMUNAUTE)?.value;
  return communautes.find((c) => c.id === choisie) ?? communautes[0] ?? null;
});

// Nombre d'éléments qui attendent une action, par communauté gérée : membres en attente, réponses à donner
// à l'IFT, check-in du moment (en cours ou dans les 18 h), bilans à faire (30 jours), propositions de soutien.
// Sert à signaler ce qui attend dans une communauté qui n'est pas celle affichée.
export const aTraiterParCommunaute = cache(async (userId: string) => {
  const ids = (await communautesGerees(userId)).map((c) => c.id);
  const parId = new Map<string, number>(ids.map((id) => [id, 0]));
  if (ids.length < 2) return parId;
  const maintenant = Date.now();
  const ajouter = (lignes: { communauteId: string; _count: { _all: number } }[]) => {
    for (const l of lignes) parId.set(l.communauteId, (parId.get(l.communauteId) ?? 0) + l._count._all);
  };
  const [membres, demandes, checkins, bilans, propositions] = await Promise.all([
    db.membreCommunaute.groupBy({ by: ["communauteId"], where: { communauteId: { in: ids }, statut: "en_attente" }, _count: { _all: true } }),
    db.demandeSalle.groupBy({ by: ["communauteId"], where: { communauteId: { in: ids }, statut: "contre_proposition" }, _count: { _all: true } }),
    db.evenement.groupBy({
      by: ["communauteId"],
      where: { communauteId: { in: ids }, statut: "publie", fin: { gte: new Date(maintenant) }, debut: { lte: new Date(maintenant + 18 * 3600_000) } },
      _count: { _all: true },
    }),
    db.evenement.groupBy({
      by: ["communauteId"],
      where: { communauteId: { in: ids }, statut: "publie", bilan: null, fin: { lt: new Date(maintenant), gte: new Date(maintenant - 30 * 86_400_000) } },
      _count: { _all: true },
    }),
    db.propositionSoutien.groupBy({ by: ["communauteId"], where: { communauteId: { in: ids }, statut: "envoyee" }, _count: { _all: true } }),
  ]);
  for (const lignes of [membres, demandes, checkins, bilans, propositions]) ajouter(lignes);
  return parId;
});
