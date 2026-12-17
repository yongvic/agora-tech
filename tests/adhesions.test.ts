import { beforeEach, expect, it } from "vitest";
import { db } from "@/lib/db";
import { appliquerDecision, deposerAdhesion } from "@/lib/adhesions";
import { anonymiserCompte } from "@/lib/comptes";
import { celluleCsv } from "@/lib/csv-membres";
import { cheminSur } from "@/lib/retour-auth";
import { creerCommunaute, creerUser, viderBase } from "./aide";

beforeEach(viderBase);

it("crée une adhésion libre sans suivi et ne modifie pas une adhésion existante", async () => {
  const u = await creerUser();
  const c = await creerCommunaute();
  const formulaire = new FormData();
  const cle = { userId_communauteId: { userId: u.id, communauteId: c.id } };
  await deposerAdhesion(u.id, c.slug, formulaire);
  const avant = await db.membreCommunaute.findUniqueOrThrow({ where: cle });
  await db.communaute.update({ where: { id: c.id }, data: { modeAdhesion: "validation" } });
  await deposerAdhesion(u.id, c.slug, formulaire);
  expect(avant.statut).toBe("membre");
  expect(await db.membreCommunaute.findUniqueOrThrow({ where: cle })).toEqual(avant);
  expect(await db.suiviCommunaute.count({ where: { userId: u.id } })).toBe(0);
});

it("valide les réponses facultatives, contrôle le périmètre et décide une seule fois", async () => {
  const u = await creerUser();
  const responsable = await creerUser({ role: "responsable" });
  const autre = await creerUser({ role: "responsable" });
  const c = await creerCommunaute(responsable.id);
  const questions = ["Tes sujets préférés ?", "Ton niveau ?"];
  await db.communaute.update({ where: { id: c.id }, data: { modeAdhesion: "validation", questionsAdhesion: questions } });
  const formulaire = new FormData();
  expect(await deposerAdhesion(u.id, c.slug, formulaire)).toBe("questions-modifiees");
  formulaire.set("questions", JSON.stringify(questions));
  formulaire.set("reponse-0", " Web ");
  await deposerAdhesion(u.id, c.slug, formulaire);
  expect(await db.membreCommunaute.findFirst()).toMatchObject({
    statut: "en_attente", afficherPubliquement: false, reponses: [{ question: questions[0], reponse: "Web" }],
  });
  expect((await appliquerDecision(c.id, autre.id, "responsable", u.id, "membre")).count).toBe(0);
  expect((await appliquerDecision(c.id, responsable.id, "responsable", u.id, "membre")).count).toBe(1);
  expect((await appliquerDecision(c.id, responsable.id, "responsable", u.id, "refusee")).count).toBe(0);
  await anonymiserCompte(u.id);
  expect(await db.membreCommunaute.count()).toBe(0);
});

it("garde l’ancre de retour, exclut les origines externes et neutralise les cellules CSV", () => {
  expect(cheminSur("/communautes/gdg-lome#adhesion")).toBe("/communautes/gdg-lome#adhesion");
  expect(cheminSur("//agora.invalid/a")).toBeNull();
  expect(cheminSur("/a/..//exemple.test")).toBeNull();
  expect(celluleCsv(" =1+1")).toBe(`"' =1+1"`);
  expect(celluleCsv(`Awa, "nom"`)).toBe(`"Awa, ""nom"""`);
});
