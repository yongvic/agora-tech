import pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { estBaseDeDemo, reinitialiserDemo } from "../scripts/donnees-demo.mjs";
import { creerUser, viderBase } from "./aide";

// Site de démonstration en ligne : remise à zéro à chaque déploiement et chaque nuit.
// Le point vital est le garde-fou : jamais vider une base qui contient de vrais comptes.
let client: pg.Client;
beforeAll(async () => {
  client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
});
afterAll(() => client.end());
beforeEach(viderBase);

describe("données de démonstration", () => {
  it("remplit une base vide avec les comptes de test et un agenda à venir", async () => {
    await reinitialiserDemo(client);
    const comptes = await db.user.findMany({ where: { email: { in: ["admin@demo.test", "awa@demo.test", "kossi@demo.test", "sena@demo.test"] } } });
    expect(comptes).toHaveLength(4);
    expect(await db.evenement.count({ where: { statut: "publie", debut: { gt: new Date() } } })).toBeGreaterThan(0);
  });

  it("se remet à zéro sans doubler les données", async () => {
    await reinitialiserDemo(client);
    const avant = await db.user.count();
    await reinitialiserDemo(client);
    expect(await db.user.count()).toBe(avant);
  });

  it("garde les bases Notion déjà créées (sinon chaque nuit en créerait de nouvelles)", async () => {
    await db.baseNotion.create({ data: { table: "communaute", databaseId: "base-demo", dataSourceId: "source-demo" } });
    await reinitialiserDemo(client);
    expect(await db.baseNotion.count()).toBe(1);
  });

  it("refuse de vider une base qui contient de vrais comptes", async () => {
    await creerUser({ email: "vraie.personne@exemple.org" });
    expect(await estBaseDeDemo(client)).toBe(false);
    await expect(reinitialiserDemo(client)).rejects.toThrow(/vrais comptes/);
    expect(await db.user.count()).toBe(1);
  });
});
