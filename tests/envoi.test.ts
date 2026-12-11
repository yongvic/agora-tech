import { beforeEach, describe, expect, it } from "vitest";
import { deposer, PRIORITE, QUOTA_JOUR, RESERVE_CRITIQUE, traiterFile } from "@/lib/canaux/envoi";
import { rendre } from "@/lib/canaux/gabarit";
import { db } from "@/lib/db";
import { viderBase } from "./aide";

beforeEach(viderBase);

const contenu = { sujet: "Sujet", titre: "Titre", paragraphes: ["Bonjour"] };
const message = (cle: string, priorite: number = PRIORITE.normale) => ({ cle, destinataire: `${cle.replace(/\W/g, "")}@exemple.org`, contenu, priorite });

// Simule les envois déjà partis dans les dernières 24 h.
async function dejaEnvoyes(n: number) {
  await db.fileMessage.createMany({
    data: Array.from({ length: n }, (_, i) => ({ cle: `ancien:${i}`, destinataire: "a@exemple.org", sujet: "s", texte: "t", statut: "envoye", envoyeLe: new Date(Date.now() - 3600_000) })),
  });
}

describe("file d'envoi", () => {
  it("envoie les messages critiques avant la lettre et les autres", async () => {
    await deposer([message("lettre:1", PRIORITE.lettre), message("normal:1"), message("confirmer:1", PRIORITE.critique)]);
    const ordre: string[] = [];
    await traiterFile({ envoyer: async (m) => ordre.push(m.destinataire) });
    expect(ordre).toEqual(["confirmer1@exemple.org", "normal1@exemple.org", "lettre1@exemple.org"]);
  });

  it("ne dépasse jamais le quota journalier", async () => {
    await dejaEnvoyes(QUOTA_JOUR - 2);
    await deposer([message("a:1"), message("a:2"), message("a:3")]);
    const r = await traiterFile({ envoyer: async () => {} });
    expect(r.envoyes).toBe(2);
    expect(await db.fileMessage.count({ where: { statut: "en_attente" } })).toBe(1);
  });

  it("garde une réserve que la lettre d'info ne consomme pas", async () => {
    await dejaEnvoyes(QUOTA_JOUR - RESERVE_CRITIQUE - 1);
    await deposer([message("lettre:1", PRIORITE.lettre), message("lettre:2", PRIORITE.lettre), message("confirmer:1", PRIORITE.critique)]);
    const r = await traiterFile({ envoyer: async () => {} });
    // La confirmation passe et consomme la dernière place hors réserve : les deux lettres attendent.
    expect(r.envoyes).toBe(1);
    expect((await db.fileMessage.findUniqueOrThrow({ where: { cle: "confirmer:1" } })).statut).toBe("envoye");
    expect(await db.fileMessage.count({ where: { cle: { startsWith: "lettre:" }, statut: "en_attente" } })).toBe(2);
  });

  it("une erreur de quota Gmail ne consomme pas d'essai et arrête le passage", async () => {
    await deposer([message("a:1"), message("a:2")]);
    const r = await traiterFile({ envoyer: async () => { throw new Error("550 5.4.5 Daily user sending limit exceeded"); } });
    expect(r.quotaAtteint).toBe(true);
    const messages = await db.fileMessage.findMany({ orderBy: { cle: "asc" } });
    expect(messages.map((m) => [m.statut, m.tentatives])).toEqual([["en_attente", 0], ["en_attente", 0]]);
    expect(messages[0].prochainEssai.getTime()).toBeGreaterThan(Date.now() + 50 * 60_000);
  });

  it("espace les essais après une erreur ordinaire, puis abandonne", async () => {
    await deposer([message("a:1")]);
    const echoue = async () => { throw new Error("Adresse refusée"); };
    let maintenant = Date.now();
    for (let i = 0; i < 5; i++) {
      await traiterFile({ envoyer: echoue, maintenant });
      maintenant += 24 * 3600_000; // assez tard pour que l'essai suivant soit dû
    }
    const m = await db.fileMessage.findUniqueOrThrow({ where: { cle: "a:1" } });
    expect([m.statut, m.tentatives]).toEqual(["echec", 5]);
  });

  it("n'envoie pas avant l'heure de l'essai suivant", async () => {
    await deposer([message("a:1")]);
    await traiterFile({ envoyer: async () => { throw new Error("Adresse refusée"); } });
    const r = await traiterFile({ envoyer: async () => {} });
    expect(r.envoyes).toBe(0);
  });

  it("ne dépose jamais deux fois la même clé", async () => {
    expect(await deposer([message("a:1")])).toBe(1);
    expect(await deposer([message("a:1")])).toBe(0);
  });
});

describe("gabarit", () => {
  it("rend le lien de désabonnement cliquable et échappé", () => {
    const { html, texte } = rendre({ ...contenu, desabonnement: "https://exemple.org/desabonner/a?b=<c>" });
    expect(html).toContain('<a href="https://exemple.org/desabonner/a?b=&lt;c&gt;"');
    expect(texte).toContain("Se désabonner : https://exemple.org/desabonner/a?b=<c>");
  });
});
