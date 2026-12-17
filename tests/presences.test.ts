import { beforeEach, describe, expect, it } from "vitest";
import { synchroniser } from "@/lib/checkin";
import { mesurer } from "@/lib/conventions";
import { db } from "@/lib/db";
import { calculerImpact } from "@/lib/impact";
import { plafondExpress } from "@/lib/presences";
import { peutVoter } from "@/lib/trophees";
import { creerUser, deplacerEvenement, scenarioEvenement, viderBase } from "./aide";

beforeEach(viderBase);

const express = (i: number) => ({ cle: `e${i}`, type: "express", nom: `Personne ${i}`, email: `personne${i}@exemple.org`, telephone: "+228 90 00 00 00", le: Date.now() });

describe("passeport express", () => {
  it("est plafonné à 15 % de la capacité, 5 au minimum", () => {
    expect(plafondExpress(10)).toBe(5);
    expect(plafondExpress(100)).toBe(15);
  });

  it("refuse les créations au-delà du plafond, sans bloquer les autres entrées", async () => {
    const { evenement, responsable } = await scenarioEvenement({ dansHeures: 1, capacite: 20 });
    const elements = Array.from({ length: 7 }, (_, i) => express(i));
    const r = await synchroniser(evenement, responsable.id, { elements });
    expect(r!.resultats.filter((x) => x.etat === "present")).toHaveLength(5);
    expect(r!.resultats.filter((x) => x.etat === "plafond")).toHaveLength(2);
    expect(await db.presence.count({ where: { evenementId: evenement.id } })).toBe(5);
  });

  it("n'accepte un compte existant que si le téléphone correspond", async () => {
    const { evenement, responsable } = await scenarioEvenement({ dansHeures: 1 });
    await creerUser({ email: "afi@exemple.org" }); // téléphone +228 90 00 00 00
    const r = await synchroniser(evenement, responsable.id, {
      elements: [{ ...express(1), email: "afi@exemple.org", telephone: "+228 91 11 11 11" }],
    });
    expect(r!.resultats[0].etat).toBe("invalide");
  });

  it("un compte existant non inscrit saisi en express n'est jamais une présence vérifiée", async () => {
    const { evenement, responsable } = await scenarioEvenement({ dansHeures: 1 });
    const afi = await creerUser({ email: "afi@exemple.org", emailVerified: true });
    const r = await synchroniser(evenement, responsable.id, { elements: [{ ...express(1), email: "afi@exemple.org" }] });
    expect(r!.resultats[0].etat).toBe("present");
    const p = await db.presence.findFirstOrThrow({ where: { userId: afi.id } });
    expect(p.mode).toBe("express_compte");
    expect(await peutVoter(afi.id, new Date().getUTCFullYear())).toBe(false);
  });

  it("un compte existant inscrit à l'événement compte comme une coche dans la liste", async () => {
    const { evenement, responsable } = await scenarioEvenement({ dansHeures: 1 });
    const afi = await creerUser({ email: "afi@exemple.org" });
    await db.inscription.create({ data: { evenementId: evenement.id, userId: afi.id, statut: "inscrit" } });
    await synchroniser(evenement, responsable.id, { elements: [{ ...express(1), email: "afi@exemple.org" }] });
    expect((await db.presence.findFirstOrThrow({ where: { userId: afi.id } })).mode).toBe("manuel");
  });
});

describe("chiffres fiables", () => {
  async function evenementPasseAvecPresences() {
    const s = await scenarioEvenement({ dansHeures: 1, capacite: 40 });
    const qr = await creerUser();
    await db.presence.create({ data: { evenementId: s.evenement.id, userId: qr.id, mode: "qr", scanneeLe: new Date() } });
    await synchroniser(s.evenement, s.responsable.id, { elements: [express(1), express(2)] });
    await deplacerEvenement(s.evenement.id, -5);
    return { ...s, qr };
  }

  it("les engagements de convention ignorent les express non confirmés", async () => {
    const { communaute } = await evenementPasseAvecPresences();
    const debut = new Date(Date.now() - 30 * 86_400_000);
    expect(await mesurer("participants_uniques", communaute.id, debut, new Date())).toBe(1);
    await db.user.updateMany({ where: { email: "personne1@exemple.org" }, data: { emailVerified: true } });
    expect(await mesurer("participants_uniques", communaute.id, debut, new Date())).toBe(2);
  });

  it("l'impact montre les express non confirmés à part", async () => {
    await evenementPasseAvecPresences();
    const i = await calculerImpact({ annee: new Date().getUTCFullYear() }, Date.now());
    expect(i.presences).toBe(3);
    expect(i.expressNonConfirmees).toBe(2);
  });

  it("seule une présence vérifiée de l'année ouvre le vote", async () => {
    await evenementPasseAvecPresences();
    const annee = new Date().getUTCFullYear();
    const qr = await db.user.findFirstOrThrow({ where: { presences: { some: { mode: "qr" } } } });
    const exp = await db.user.findUniqueOrThrow({ where: { email: "personne1@exemple.org" } });
    expect(await peutVoter(qr.id, annee)).toBe(true);
    expect(await peutVoter(qr.id, annee - 1)).toBe(false);
    expect(await peutVoter(exp.id, annee)).toBe(false);
  });
});

describe("fenêtre du check-in", () => {
  it("la liste ferme 12 h après la fin, l'envoi des présences 72 h après", async () => {
    const { evenementPourCheckin } = await import("@/lib/checkin");
    const { evenement, responsable } = await scenarioEvenement();
    await deplacerEvenement(evenement.id, -24); // fini depuis 22 h
    expect(await evenementPourCheckin(evenement.id, responsable.id, "responsable", "liste")).toBeNull();
    expect(await evenementPourCheckin(evenement.id, responsable.id, "responsable", "envoi")).not.toBeNull();
    await deplacerEvenement(evenement.id, -80);
    expect(await evenementPourCheckin(evenement.id, responsable.id, "responsable", "envoi")).toBeNull();
  });

  it("refuse un organisateur d'une autre communauté", async () => {
    const { evenementPourCheckin } = await import("@/lib/checkin");
    const { evenement } = await scenarioEvenement({ dansHeures: 1 });
    const autre = await creerUser({ role: "responsable" });
    expect(await evenementPourCheckin(evenement.id, autre.id, "responsable")).toBeNull();
  });
});
