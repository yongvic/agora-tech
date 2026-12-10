import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { desinscrire, inscrire, libererPlace, rangAttente } from "@/lib/inscriptions";
import { creerUser, scenarioEvenement, viderBase } from "./aide";

beforeEach(viderBase);

describe("inscriptions et liste d'attente", () => {
  it("ne dépasse jamais la capacité, même avec des demandes simultanées", async () => {
    const { evenement } = await scenarioEvenement({ capacite: 3 });
    const personnes = await Promise.all(Array.from({ length: 6 }, () => creerUser()));
    const resultats = await Promise.all(personnes.map((p) => inscrire(p.id, evenement.id)));
    expect(resultats.every((r) => r.ok)).toBe(true);
    expect(await db.inscription.count({ where: { evenementId: evenement.id, statut: "inscrit" } })).toBe(3);
    expect(await db.inscription.count({ where: { evenementId: evenement.id, statut: "en_attente" } })).toBe(3);
  });

  it("donne la place libérée à la première personne de la liste d'attente", async () => {
    const { evenement } = await scenarioEvenement({ capacite: 1 });
    const [a, b, c] = [await creerUser(), await creerUser(), await creerUser()];
    await inscrire(a.id, evenement.id);
    await inscrire(b.id, evenement.id);
    await inscrire(c.id, evenement.id);
    expect(await rangAttente(evenement.id, c.id)).toBe(2);
    const r = await desinscrire(a.id, evenement.id);
    expect(r.ok && r.promu).toBe(b.id);
    expect(await rangAttente(evenement.id, c.id)).toBe(1);
  });

  it("est idempotente : une double inscription ne prend pas deux places", async () => {
    const { evenement } = await scenarioEvenement({ capacite: 5 });
    const a = await creerUser();
    await inscrire(a.id, evenement.id);
    await inscrire(a.id, evenement.id);
    expect(await db.inscription.count({ where: { evenementId: evenement.id } })).toBe(1);
  });

  it("ne libère une place non confirmée qu'une seule fois", async () => {
    const { evenement } = await scenarioEvenement({ capacite: 1 });
    const [a, b] = [await creerUser(), await creerUser()];
    await inscrire(a.id, evenement.id);
    await inscrire(b.id, evenement.id);
    const ins = await db.inscription.findUniqueOrThrow({ where: { evenementId_userId: { evenementId: evenement.id, userId: a.id } } });
    const [r1, r2] = [await libererPlace(ins.id), await libererPlace(ins.id)];
    expect(r1).toMatchObject({ liberee: true, promu: b.id });
    expect(r2.liberee).toBe(false);
  });
});
